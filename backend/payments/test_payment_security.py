"""Unit tests for payment verification security."""
import os
import sys
import unittest
from types import SimpleNamespace
from unittest.mock import patch

import django

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "core.settings")
os.environ["USE_SQLITE_FOR_TESTS"] = "True"
_BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)
django.setup()

from django.test import override_settings  # noqa: E402
from rest_framework.test import APIClient  # noqa: E402


class PaymentSecurityTests(unittest.TestCase):
    def setUp(self) -> None:
        self.client = APIClient()
        self.user = SimpleNamespace(is_authenticated=True, pk=1, id=1, username="student1")

    def test_bkash_execute_requires_authentication(self) -> None:
        resp = self.client.post("/api/payments/bkash/execute/", {"paymentID": "BK-123"}, format="json")
        self.assertIn(resp.status_code, (401, 403))

    @override_settings(DEBUG=False, ALLOW_MOCK_PAYMENTS=False)
    def test_bkash_execute_blocked_in_production(self) -> None:
        self.client.force_authenticate(user=self.user)
        resp = self.client.post("/api/payments/bkash/execute/", {"paymentID": "BK-123"}, format="json")
        self.assertEqual(resp.status_code, 403)

    @override_settings(DEBUG=False, ALLOW_MOCK_PAYMENTS=False)
    def test_checkout_simulated_payment_blocked_in_production(self) -> None:
        self.client.force_authenticate(user=self.user)
        resp = self.client.post("/api/payments/checkout/", {"payment_method": "DirectCard"}, format="json")
        self.assertEqual(resp.status_code, 403)

    def test_sslcommerz_success_requires_val_id(self) -> None:
        resp = self.client.post("/api/payments/success/", {"tran_id": "TXN-123"}, format="json")
        self.assertEqual(resp.status_code, 400)


if __name__ == "__main__":
    unittest.main()
