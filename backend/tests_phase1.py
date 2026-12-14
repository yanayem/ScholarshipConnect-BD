"""Phase 1 unit & integration tests (Webhooks, Exports, AI Monitoring)."""
import json
import os
import sys
import threading
import time
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from types import SimpleNamespace

import django

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "core.settings")
os.environ["USE_SQLITE_FOR_TESTS"] = "True"
_BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)
django.setup()

from ai_assistant.monitoring import get_ai_metrics_summary, record_ai_metric  # noqa: E402
from rest_framework.test import APIClient  # noqa: E402
from scholarships.exports import build_export_response, sanitize_spreadsheet_cell  # noqa: E402
from webhooks.security import (  # noqa: E402
    UnsafeWebhookURLError,
    sign_payload,
    validate_outbound_url,
    verify_webhook_signature,
)


class Phase1Tests(unittest.TestCase):
    def test_webhook_ssrf_and_signature(self) -> None:
        with self.assertRaises(UnsafeWebhookURLError):
            validate_outbound_url("http://169.254.169.254/latest/meta-data/")
        with self.assertRaises(UnsafeWebhookURLError):
            validate_outbound_url("ftp://example.com/hook")

        secret = "whsec_test_123"
        ts = int(time.time())
        body = b'{"event":"scholarship.created"}'
        sig = sign_payload(secret, ts, body)
        self.assertTrue(verify_webhook_signature(secret, str(ts), body, sig))
        self.assertFalse(verify_webhook_signature(secret, str(ts - 1000), body, sig))
        self.assertFalse(verify_webhook_signature(secret, str(ts), body, "v1=bad"))

    def test_webhook_local_receiver_delivery(self) -> None:
        received = []

        class Handler(BaseHTTPRequestHandler):
            def do_POST(self):
                length = int(self.headers.get("Content-Length", "0"))
                received.append(json.loads(self.rfile.read(length).decode("utf-8")))
                self.send_response(200)
                self.end_headers()

            def log_message(self, *args):
                pass

        server = HTTPServer(("127.0.0.1", 0), Handler)
        port = server.server_address[1]
        t = threading.Thread(target=server.serve_forever, daemon=True)
        t.start()
        try:
            import requests

            resp = requests.post(f"http://127.0.0.1:{port}/hook", json={"event": "scholarship.created"}, timeout=3)
            self.assertEqual(resp.status_code, 200)
            self.assertEqual(received[0]["event"], "scholarship.created")
        finally:
            server.shutdown()
            server.server_close()

    def test_export_formats_and_formula_injection(self) -> None:
        self.assertEqual(sanitize_spreadsheet_cell("=CMD()"), "'=CMD()")
        self.assertEqual(sanitize_spreadsheet_cell("+1+1"), "'+1+1")
        records = [{"id": 1, "title": "DAAD", "country": "Germany", "amount": "=1+1"}]
        cols = ["id", "title", "country", "amount"]

        for fmt, expected_ct in [
            ("json", "application/json"),
            ("csv", "text/csv"),
            ("xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
            ("pdf", "application/pdf"),
        ]:
            resp = build_export_response(records, cols, fmt, "Test Export", "test")
            self.assertEqual(resp.status_code, 200)
            self.assertIn(expected_ct, resp["Content-Type"])
            self.assertGreater(len(resp.content), 10)

    def test_export_and_metrics_auth(self) -> None:
        client = APIClient()
        self.assertIn(client.get("/api/scholarships/export/").status_code, (401, 403))
        self.assertIn(client.get("/api/ai/metrics/").status_code, (401, 403))

        record_ai_metric("groq", "llama-3.3-70b-versatile", 120.5, 100, 50, True, False, 10.0)
        summary = get_ai_metrics_summary()
        self.assertGreaterEqual(summary["total_requests"], 1)

        admin = SimpleNamespace(is_authenticated=True, is_staff=True, pk=1, id=1)
        client.force_authenticate(user=admin)
        resp = client.get("/api/ai/metrics/")
        self.assertEqual(resp.status_code, 200)


if __name__ == "__main__":
    unittest.main()
