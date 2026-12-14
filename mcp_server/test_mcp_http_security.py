"""Integration tests for secured MCP Streamable HTTP transport."""
import asyncio
import unittest

import httpx

from mcp_server.server import create_secured_http_app, mcp


class MCPHTTPSecurityTests(unittest.TestCase):
    def setUp(self) -> None:
        self.token = "test-mcp-secret-token-12345"
        mcp._session_manager = None
        self.app = create_secured_http_app(
            auth_token=self.token,
            allowed_origins=["http://localhost:8000"],
            rate_limit_requests=3,
            rate_limit_window=60,
            timeout_seconds=5.0,
            read_only=True,
        )

    def _request(self, method: str, path: str = "/mcp", headers=None, json_body=None):
        async def _run():
            async with mcp.session_manager.run():
                transport = httpx.ASGITransport(app=self.app)
                async with httpx.AsyncClient(transport=transport, base_url="http://localhost:8000") as client:
                    return await client.request(method, path, headers=headers, json=json_body)

        return asyncio.run(_run())

    def test_missing_credentials_rejected(self) -> None:
        resp = self._request("POST", "/mcp", json_body={"jsonrpc": "2.0", "id": 1, "method": "initialize"})
        self.assertEqual(resp.status_code, 401)

    def test_invalid_credentials_rejected(self) -> None:
        resp = self._request(
            "POST",
            "/mcp",
            headers={"Authorization": "Bearer wrong-token"},
            json_body={"jsonrpc": "2.0", "id": 1, "method": "initialize"},
        )
        self.assertEqual(resp.status_code, 401)

    def test_disallowed_origin_rejected(self) -> None:
        resp = self._request(
            "POST",
            "/mcp",
            headers={
                "Authorization": f"Bearer {self.token}",
                "Origin": "https://evil.example.com",
            },
            json_body={"jsonrpc": "2.0", "id": 1, "method": "initialize"},
        )
        self.assertEqual(resp.status_code, 403)

    def test_mutating_http_method_rejected_in_read_only_mode(self) -> None:
        resp = self._request(
            "PUT",
            "/mcp",
            headers={"Authorization": f"Bearer {self.token}"},
        )
        self.assertEqual(resp.status_code, 403)

    def test_rate_limiting_enforced(self) -> None:
        headers = {
            "Authorization": f"Bearer {self.token}",
            "Accept": "application/json, text/event-stream",
        }

        async def _run():
            async with mcp.session_manager.run():
                transport = httpx.ASGITransport(app=self.app)
                async with httpx.AsyncClient(transport=transport, base_url="http://localhost") as client:
                    for _ in range(3):
                        resp = await client.get("/mcp", headers=headers)
                        self.assertNotEqual(resp.status_code, 429)
                    resp = await client.get("/mcp", headers=headers)
                    self.assertEqual(resp.status_code, 429)

        asyncio.run(_run())

    def test_valid_authenticated_mcp_initialize_succeeds(self) -> None:
        resp = self._request(
            "POST",
            "/mcp",
            headers={
                "Authorization": f"Bearer {self.token}",
                "Origin": "http://localhost:8000",
                "Accept": "application/json, text/event-stream",
            },
            json_body={
                "jsonrpc": "2.0",
                "id": 1,
                "method": "initialize",
                "params": {
                    "protocolVersion": "2024-11-05",
                    "capabilities": {},
                    "clientInfo": {"name": "test-client", "version": "1.0.0"},
                },
            },
        )
        self.assertIn(resp.status_code, (200, 202))


if __name__ == "__main__":
    unittest.main()
