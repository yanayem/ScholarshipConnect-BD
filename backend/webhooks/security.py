"""Security helpers for outbound and inbound webhooks."""
import hashlib
import hmac
import ipaddress
import socket
import time
from urllib.parse import urlparse

from django.conf import settings


SUPPORTED_EVENTS = {
    "scholarship.created",
    "scholarship.updated",
    "scholarship.deadline_changed",
    "ingestion.completed",
    "ingestion.validated",
    "ingestion.duplicate",
    "ingestion.failed",
    "data_quality.alert",
    "workflow.completed",
    "workflow.failed",
}


class UnsafeWebhookURLError(ValueError):
    """Raised when a webhook URL fails SSRF validation."""


def validate_outbound_url(url: str) -> str:
    """Validate that an outbound webhook URL is safe from SSRF."""
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https"):
        raise UnsafeWebhookURLError("Only http and https schemes are allowed.")
    if not parsed.hostname:
        raise UnsafeWebhookURLError("Webhook URL must include a hostname.")

    allow_local = getattr(settings, "WEBHOOK_ALLOW_LOCALHOST", False)
    hostname = parsed.hostname.lower()
    if hostname in ("localhost", "127.0.0.1", "::1") and not allow_local:
        raise UnsafeWebhookURLError("Localhost webhook targets are blocked.")

    try:
        addr_info = socket.getaddrinfo(hostname, parsed.port or (443 if parsed.scheme == "https" else 80))
    except socket.gaierror as exc:
        raise UnsafeWebhookURLError(f"Could not resolve hostname: {hostname}") from exc

    for _, _, _, _, sockaddr in addr_info:
        ip_str = sockaddr[0]
        ip_obj = ipaddress.ip_address(ip_str)
        if ip_obj.is_loopback and allow_local:
            continue
        if (
            ip_obj.is_private
            or ip_obj.is_loopback
            or ip_obj.is_link_local
            or ip_obj.is_multicast
            or ip_obj.is_reserved
        ):
            raise UnsafeWebhookURLError(f"Blocked unsafe IP address: {ip_str}")

    return url


def sign_payload(secret: str, timestamp: int, body_bytes: bytes) -> str:
    """Generate an HMAC-SHA256 signature header value."""
    signed_content = f"{timestamp}.".encode("utf-8") + body_bytes
    digest = hmac.new(secret.encode("utf-8"), signed_content, hashlib.sha256).hexdigest()
    return f"v1={digest}"


def verify_webhook_signature(
    secret: str,
    timestamp_header: str,
    body_bytes: bytes,
    signature_header: str,
    max_age_seconds: int = 300,
) -> bool:
    """Verify HMAC-SHA256 signature and timestamp freshness to prevent replay attacks."""
    if not secret or not timestamp_header or not signature_header:
        return False
    try:
        timestamp = int(timestamp_header)
    except ValueError:
        return False

    now = int(time.time())
    if abs(now - timestamp) > max_age_seconds:
        return False

    expected = sign_payload(secret, timestamp, body_bytes)
    return hmac.compare_digest(expected, signature_header.strip())
