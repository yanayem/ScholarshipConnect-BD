"""Security middleware for MCP Streamable HTTP transport."""
import asyncio
import hmac
import json
import logging
import time
from collections import defaultdict, deque
from typing import Deque, Dict, Iterable, List, Optional

logger = logging.getLogger("mcp_server.audit")


class SlidingWindowRateLimiter:
    """Simple in-memory sliding-window rate limiter keyed by client IP."""

    def __init__(self, max_requests: int = 60, window_seconds: int = 60) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: Dict[str, Deque[float]] = defaultdict(deque)

    def allow(self, key: str, now: Optional[float] = None) -> bool:
        current = now if now is not None else time.monotonic()
        cutoff = current - self.window_seconds
        bucket = self._hits[key]
        while bucket and bucket[0] <= cutoff:
            bucket.popleft()
        if len(bucket) >= self.max_requests:
            return False
        bucket.append(current)
        return True


class MCPStreamableHTTPSecurityMiddleware:
    """ASGI middleware enforcing auth, origin, rate-limit, timeout, and audit logging."""

    def __init__(
        self,
        app,
        auth_token: str,
        allowed_origins: Optional[Iterable[str]] = None,
        rate_limiter: Optional[SlidingWindowRateLimiter] = None,
        timeout_seconds: float = 10.0,
        read_only: bool = True,
    ) -> None:
        self.app = app
        self.auth_token = auth_token
        self.allowed_origins: List[str] = list(allowed_origins or [])
        self.rate_limiter = rate_limiter or SlidingWindowRateLimiter()
        self.timeout_seconds = timeout_seconds
        self.read_only = read_only

    async def _send_json_error(self, send, status: int, detail: str, extra_headers=None) -> None:
        body = json.dumps({"error": detail}).encode("utf-8")
        headers = [
            (b"content-type", b"application/json"),
            (b"content-length", str(len(body)).encode("ascii")),
        ]
        if extra_headers:
            headers.extend(extra_headers)
        await send({"type": "http.response.start", "status": status, "headers": headers})
        await send({"type": "http.response.body", "body": body})

    async def __call__(self, scope, receive, send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        start = time.monotonic()
        headers = {k.decode("latin1").lower(): v.decode("latin1") for k, v in scope.get("headers", [])}
        client = scope.get("client")
        client_ip = client[0] if client else "unknown"
        method = scope.get("method", "GET").upper()
        path = scope.get("path", "/")
        status_code = 500

        async def tracked_send(message) -> None:
            nonlocal status_code
            if message["type"] == "http.response.start":
                status_code = message["status"]
            await send(message)

        try:
            # 1. Origin validation (if Origin header is present)
            origin = headers.get("origin")
            if origin and self.allowed_origins and origin not in self.allowed_origins:
                status_code = 403
                await self._send_json_error(send, 403, "Origin not allowed")
                return

            # 2. Bearer token authentication
            auth_header = headers.get("authorization", "")
            if not auth_header.startswith("Bearer "):
                status_code = 401
                await self._send_json_error(
                    send,
                    401,
                    "Missing or malformed Authorization header",
                    extra_headers=[(b"www-authenticate", b"Bearer")],
                )
                return

            provided_token = auth_header[len("Bearer "):].strip()
            if not self.auth_token or not hmac.compare_digest(provided_token, self.auth_token):
                status_code = 401
                await self._send_json_error(
                    send,
                    401,
                    "Invalid authentication token",
                    extra_headers=[(b"www-authenticate", b"Bearer")],
                )
                return

            # 3. Read-only method enforcement
            if self.read_only and method not in ("GET", "POST", "DELETE", "OPTIONS"):
                status_code = 403
                await self._send_json_error(send, 403, "Method not permitted in read-only mode")
                return

            # 4. Rate limiting
            if not self.rate_limiter.allow(client_ip):
                status_code = 429
                await self._send_json_error(send, 429, "Rate limit exceeded")
                return

            # 5. Timeout handling
            try:
                await asyncio.wait_for(
                    self.app(scope, receive, tracked_send),
                    timeout=self.timeout_seconds,
                )
            except asyncio.TimeoutError:
                status_code = 504
                await self._send_json_error(send, 504, "Request timed out")
        finally:
            duration_ms = round((time.monotonic() - start) * 1000, 2)
            logger.info(
                "mcp_http method=%s path=%s client_ip=%s status=%s duration_ms=%s",
                method,
                path,
                client_ip,
                status_code,
                duration_ms,
            )
