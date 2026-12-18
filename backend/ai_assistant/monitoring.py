"""Lightweight AI cost and performance monitoring (no PII/SOP/key logging)."""
import threading
import time
from collections import deque
from typing import Any, Deque, Dict

from rest_framework import permissions, views
from rest_framework.response import Response

_LOCK = threading.Lock()
_RECORDS: Deque[Dict[str, Any]] = deque(maxlen=500)

# Approximate per-1K token pricing (USD) when configured
MODEL_PRICING_PER_1K = {
    "llama-3.3-70b-versatile": 0.00059,
    "gemini-2.0-flash": 0.00010,
}


def estimate_cost_usd(model: str, input_tokens: int, output_tokens: int) -> float:
    rate = MODEL_PRICING_PER_1K.get(model, 0.0)
    return round(((input_tokens + output_tokens) / 1000.0) * rate, 6)


def record_ai_metric(
    provider: str,
    model: str,
    duration_ms: float,
    input_tokens: int = 0,
    output_tokens: int = 0,
    success: bool = True,
    cache_hit: bool = False,
    retrieval_latency_ms: float = 0.0,
) -> Dict[str, Any]:
    entry = {
        "timestamp": round(time.time(), 3),
        "provider": provider,
        "model": model,
        "duration_ms": round(duration_ms, 2),
        "input_tokens": int(input_tokens),
        "output_tokens": int(output_tokens),
        "estimated_cost_usd": estimate_cost_usd(model, input_tokens, output_tokens),
        "success": bool(success),
        "cache_hit": bool(cache_hit),
        "retrieval_latency_ms": round(retrieval_latency_ms, 2),
    }
    with _LOCK:
        _RECORDS.append(entry)
    from django.conf import settings
    if settings.DATABASES["default"]["ENGINE"] == "djongo":
        try:
            from acquisition.pipeline import database
            database().acq_metrics.insert_one(entry.copy())
        except Exception:
            import logging
            logging.getLogger(__name__).warning("Unable to save provider metric")
    return entry


def get_ai_metrics_summary() -> Dict[str, Any]:
    with _LOCK:
        items = list(_RECORDS)
    total = len(items)
    failures = sum(1 for i in items if not i["success"])
    cache_hits = sum(1 for i in items if i["cache_hit"])
    total_cost = round(sum(i["estimated_cost_usd"] for i in items), 6)
    avg_duration = round(sum(i["duration_ms"] for i in items) / total, 2) if total else 0.0
    return {
        "total_requests": total,
        "failures": failures,
        "cache_hits": cache_hits,
        "cache_misses": total - cache_hits,
        "avg_duration_ms": avg_duration,
        "total_estimated_cost_usd": total_cost,
        "recent": items[-20:],
    }


class AIMetricsDashboardView(views.APIView):
    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        return Response(get_ai_metrics_summary())
