"""Webhook dispatch service with retry, backoff, SSRF checks, and dry-run mode."""
import json
import logging
import time
import uuid
from typing import Any, Dict, Optional

import requests
from django.utils import timezone

from .models import WebhookDelivery, WebhookEndpoint
from .security import SUPPORTED_EVENTS, UnsafeWebhookURLError, sign_payload, validate_outbound_url

logger = logging.getLogger("webhooks.delivery")


def deliver_single_webhook(
    endpoint: WebhookEndpoint,
    event_type: str,
    payload: Dict[str, Any],
    idempotency_key: Optional[str] = None,
    max_retries: int = 3,
    backoff_base: float = 0.2,
) -> WebhookDelivery:
    """Deliver a single webhook event with SSRF validation and exponential backoff."""
    if event_type not in SUPPORTED_EVENTS:
        raise ValueError(f"Unsupported webhook event: {event_type}")

    key = idempotency_key or f"{event_type}:{endpoint.pk}:{uuid.uuid4().hex}"
    existing = WebhookDelivery.objects.filter(idempotency_key=key).first()
    if existing:
        return existing

    delivery = WebhookDelivery.objects.create(
        endpoint=endpoint,
        event_type=event_type,
        idempotency_key=key,
        payload=payload,
        status="PENDING",
    )

    if endpoint.dry_run:
        delivery.status = "DRY_RUN"
        delivery.attempts = 0
        delivery.delivered_at = timezone.now()
        delivery.save()
        logger.info("webhook_dry_run endpoint=%s event=%s key=%s", endpoint.id, event_type, key)
        return delivery

    try:
        validate_outbound_url(endpoint.url)
    except UnsafeWebhookURLError as exc:
        delivery.status = "FAILED"
        delivery.error_message = str(exc)
        delivery.save()
        logger.warning("webhook_blocked_ssrf endpoint=%s event=%s err=%s", endpoint.id, event_type, exc)
        return delivery

    body_bytes = json.dumps(
        {"event": event_type, "idempotency_key": key, "data": payload},
        separators=(",", ":"),
        sort_keys=True,
    ).encode("utf-8")

    last_error = ""
    for attempt in range(1, max_retries + 1):
        delivery.attempts = attempt
        timestamp = int(time.time())
        signature = sign_payload(endpoint.secret, timestamp, body_bytes)
        headers = {
            "Content-Type": "application/json",
            "X-Webhook-Event": event_type,
            "X-Webhook-Timestamp": str(timestamp),
            "X-Webhook-Signature": signature,
            "X-Idempotency-Key": key,
        }
        try:
            resp = requests.post(endpoint.url, data=body_bytes, headers=headers, timeout=5, allow_redirects=False)
            delivery.response_status = resp.status_code
            if 200 <= resp.status_code < 300:
                delivery.status = "DELIVERED"
                delivery.delivered_at = timezone.now()
                delivery.error_message = ""
                delivery.save()
                logger.info("webhook_delivered endpoint=%s event=%s status=%s", endpoint.id, event_type, resp.status_code)
                return delivery
            last_error = f"HTTP {resp.status_code}"
        except Exception as exc:
            last_error = str(exc)

        if attempt < max_retries:
            time.sleep(backoff_base * (2 ** (attempt - 1)))

    delivery.status = "FAILED"
    delivery.error_message = last_error[:500]
    delivery.save()
    logger.error("webhook_failed endpoint=%s event=%s err=%s", endpoint.id, event_type, last_error)
    return delivery


def dispatch_webhook_event(event_type: str, payload: Dict[str, Any], idempotency_key: Optional[str] = None) -> int:
    """Fan out an event to all active subscribed endpoints."""
    if event_type not in SUPPORTED_EVENTS:
        raise ValueError(f"Unsupported webhook event: {event_type}")

    endpoints = WebhookEndpoint.objects.all()
    count = 0
    for ep in endpoints:
        if ep.is_active and (not ep.events or event_type in ep.events):
            ep_key = f"{idempotency_key}:{ep.pk}" if idempotency_key else None
            deliver_single_webhook(ep, event_type, payload, idempotency_key=ep_key)
            count += 1
    return count
