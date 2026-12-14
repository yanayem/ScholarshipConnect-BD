from django.urls import path
from .views import (
    WebhookDeliveryListView,
    WebhookDeliveryRetryView,
    WebhookEndpointListCreateView,
    WebhookInboundView,
)

urlpatterns = [
    path("endpoints/", WebhookEndpointListCreateView.as_view(), name="webhook-endpoints"),
    path("deliveries/", WebhookDeliveryListView.as_view(), name="webhook-deliveries"),
    path("deliveries/<int:pk>/retry/", WebhookDeliveryRetryView.as_view(), name="webhook-delivery-retry"),
    path("inbound/", WebhookInboundView.as_view(), name="webhook-inbound"),
]
