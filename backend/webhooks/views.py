from django.conf import settings
from rest_framework import permissions, status, views
from rest_framework.response import Response

from .models import WebhookDelivery, WebhookEndpoint
from .security import SUPPORTED_EVENTS, UnsafeWebhookURLError, validate_outbound_url, verify_webhook_signature
from .services import deliver_single_webhook


class WebhookEndpointListCreateView(views.APIView):
    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        endpoints = WebhookEndpoint.objects.all().order_by("-created_at")
        data = [
            {
                "id": ep.id,
                "name": ep.name,
                "url": ep.url,
                "events": ep.events,
                "is_active": ep.is_active,
                "dry_run": ep.dry_run,
                "rate_limit_per_minute": ep.rate_limit_per_minute,
                "created_at": ep.created_at,
            }
            for ep in endpoints
        ]
        return Response(data)

    def post(self, request):
        if "toggle" in request.data:
            try:
                endpoint = WebhookEndpoint.objects.get(pk=int(request.data["toggle"]))
            except (WebhookEndpoint.DoesNotExist, ValueError, TypeError):
                return Response({"error": "Unknown endpoint"}, status=404)
            endpoint.is_active = not endpoint.is_active
            endpoint.save(update_fields=["is_active"])
            return Response({"is_active": endpoint.is_active})
        url = request.data.get("url", "")
        try:
            validate_outbound_url(url)
        except UnsafeWebhookURLError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        events = request.data.get("events", [])
        invalid = [e for e in events if e not in SUPPORTED_EVENTS]
        if invalid:
            return Response({"error": f"Unsupported events: {invalid}"}, status=status.HTTP_400_BAD_REQUEST)

        ep = WebhookEndpoint.objects.create(
            name=request.data.get("name", "Webhook Endpoint"),
            url=url,
            secret=request.data.get("secret", ""),
            events=events,
            is_active=bool(request.data.get("is_active", True)),
            dry_run=bool(request.data.get("dry_run", False)),
            rate_limit_per_minute=int(request.data.get("rate_limit_per_minute", 60)),
        )
        return Response({"id": ep.id, "name": ep.name, "url": ep.url}, status=status.HTTP_201_CREATED)


class WebhookDeliveryListView(views.APIView):
    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        deliveries = WebhookDelivery.objects.select_related("endpoint").all()[:100]
        data = [
            {
                "id": d.id,
                "endpoint": d.endpoint.name,
                "event_type": d.event_type,
                "idempotency_key": d.idempotency_key,
                "status": d.status,
                "attempts": d.attempts,
                "response_status": d.response_status,
                "error_message": d.error_message,
                "created_at": d.created_at,
                "delivered_at": d.delivered_at,
            }
            for d in deliveries
        ]
        return Response(data)


class WebhookDeliveryRetryView(views.APIView):
    permission_classes = [permissions.IsAdminUser]

    def post(self, request, pk):
        try:
            delivery = WebhookDelivery.objects.select_related("endpoint").get(pk=pk)
        except WebhookDelivery.DoesNotExist:
            return Response({"error": "Delivery not found"}, status=status.HTTP_404_NOT_FOUND)

        retried = deliver_single_webhook(
            delivery.endpoint,
            delivery.event_type,
            delivery.payload,
            idempotency_key=f"{delivery.idempotency_key}:retry:{delivery.attempts + 1}",
        )
        return Response({"id": retried.id, "status": retried.status, "attempts": retried.attempts})


class WebhookInboundView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        secret = getattr(settings, "WEBHOOK_INBOUND_SECRET", "")
        ts = request.headers.get("X-Webhook-Timestamp", "")
        sig = request.headers.get("X-Webhook-Signature", "")
        if not verify_webhook_signature(secret, ts, request.body, sig):
            return Response({"error": "Invalid webhook signature or expired timestamp"}, status=status.HTTP_401_UNAUTHORIZED)
        return Response({"status": "accepted"}, status=status.HTTP_200_OK)
