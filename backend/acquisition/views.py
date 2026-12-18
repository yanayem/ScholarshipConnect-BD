import json
import os
import time
from collections import Counter
from datetime import timedelta
from urllib.parse import urlsplit

from django.conf import settings
from django.http import StreamingHttpResponse
from django.urls import path
from pydantic import ValidationError
from pymongo.errors import DuplicateKeyError, PyMongoError
from rest_framework.permissions import AllowAny, IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from notifications.models import Notification
from scholarships.models import Scholarship
from webhooks.security import verify_webhook_signature

from .analytics import ConsoleAnalytics
from .documents import MAX
from .llm import PROVIDERS
from .network import address
from .pipeline import database, ingest, register, review
from .retrieval import retrieve
from .schema import Source, digest, now


def analytics():
    rows = list(
        Scholarship.objects.filter(status="active").values(
            "id", "title", "country", "provider", "level", "deadline", "official_link"
        )
    )
    groups = {}
    for key in ["provider", "country", "level"]:
        groups[key] = Counter(x[key] or "Unspecified" for x in rows).most_common(20)
    return {
        "active": len(rows),
        "groups": groups,
        "graph": rows[:500],
        "missing_deadline": sum(not r["deadline"] for r in rows),
        "missing_link": sum(not r["official_link"] for r in rows),
    }


class Overview(APIView):
    permission_classes = (IsAdminUser,)

    def get(self, request):
        db = database()
        queue = list(
            db.acq_records.find({"state": "review"})
            .sort("record.extracted_at", -1)
            .limit(50)
        )
        return Response(
            {
                "sources": list(db.acq_sources.find()),
                "runs": list(db.acq_runs.find().sort("started", -1).limit(50)),
                "queue": queue,
                "states": {
                    k: db.acq_records.count_documents({"state": k})
                    for k in ("published", "rejected", "review", "publishing")
                },
                "providers": {
                    k: bool(os.environ.get(v[0])) for k, v in PROVIDERS.items()
                },
                "warnings": Counter(w for x in queue for w in x["record"]["warnings"]),
                "analytics": analytics(),
                "metrics": list(
                    db.acq_metrics.find({}, {"_id": 0}).sort("timestamp", -1).limit(100)
                ),
            }
        )

    def post(self, request):
        data = request.data
        try:
            action = data.get("action")
            if action == "register":
                src = Source.model_validate(data["source"])
                address(urlsplit(src.url).hostname)
                return Response({"id": register(src)})
            if action == "review":
                if not isinstance(data.get("id"), str):
                    raise ValueError("Invalid record")
                if (
                    data.get("decision") == "approve"
                    and data.get("verified") is not True
                ):
                    raise ValueError("Verify source before approval")
                return Response(
                    review(
                        data["id"],
                        data["decision"],
                        request.user.pk,
                        data.get("distinct") is True,
                    )
                )
            if action == "run":
                src = load_source(data["id"])
                f = request.FILES.get("file")
                if f and (src.method != "document" or f.size > MAX):
                    raise ValueError("Upload must be a document under 3 MB")
                dry = data.get("dry", True) not in (False, "false")
                return Response(ingest(src, dry, (f.name, f.read()) if f else None))
            raise ValueError("Unknown action")
        except ValidationError as e:
            return Response(
                {
                    "error": ", ".join(
                        str(x["loc"]) + " " + x["msg"] for x in e.errors()
                    )
                },
                status=400,
            )
        except (ValueError, KeyError, OSError, TypeError) as e:
            return Response({"error": str(e)[:180]}, status=400)
        except PyMongoError:
            return Response({"error": "Storage unavailable"}, status=503)


def load_source(key):
    if not isinstance(key, str):
        raise TypeError("Invalid source")
    data = database().acq_sources.find_one({"_id": key}, {"_id": 0})
    if not data:
        raise ValueError("Unknown source")
    return Source.model_validate(data)


class Schedule(APIView):
    authentication_classes = ()
    permission_classes = (AllowAny,)

    def post(self, request):
        secret = getattr(settings, "ACQUISITION_SIGNING_SECRET", "")
        stamp = request.headers.get("X-Webhook-Timestamp", "")
        sig = request.headers.get("X-Webhook-Signature", "").strip()
        if not verify_webhook_signature(secret, stamp, request.body, sig):
            return Response({"error": "Signature required"}, status=401)
        db = database()
        db.acq_receipts.create_index("expires", expireAfterSeconds=0)
        try:
            db.acq_receipts.insert_one(
                {"_id": digest(sig), "expires": now() + timedelta(minutes=11)}
            )
        except DuplicateKeyError:
            return Response({"error": "Already received"}, status=409)
        sources = db.acq_sources.find(
            {"enabled": True, "scheduled": True}, {"_id": 0}
        ).sort("verified", -1)
        runs = []
        for data in sources:
            r = ingest(Source.model_validate(data), dry=False)
            runs.append({k: r[k] for k in ["_id", "state", "stats"]})
        return Response({"runs": runs})


class Evidence(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        query = request.query_params.get("q", "").strip()
        qs = Scholarship.objects.filter(status="active")
        if request.query_params.get("id", "").isdigit():
            qs = qs.filter(pk=int(request.query_params["id"]))
        if not query or len(query) > 500:
            return Response({"error": "Enter 1–500 characters"}, status=400)
        if "id" in request.query_params and not request.query_params["id"].isdigit():
            return Response({"error": "Invalid award ID"}, status=400)
        info = {}
        _, refs = retrieve(query, list(qs), diagnostics=info)
        return Response({"citations": refs, **info})


class Summary(APIView):
    authentication_classes = ()
    permission_classes = (AllowAny,)

    def get(self, request):
        data = analytics()
        return Response(
            {k: data[k] for k in ["active", "missing_deadline", "missing_link"]}
        )


class Stream(APIView):
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        def updates():
            prev = None
            for i in range(12):
                rows = list(
                    Notification.objects.filter(user_id=request.user.pk)
                    .order_by("-created_at")
                    .values(
                        "id",
                        "title",
                        "message",
                        "created_at",
                        "is_read",
                        "scholarship_id",
                    )[:30]
                )
                yield (
                    ("data: " + json.dumps(rows, default=str) + "\n\n")
                    if rows != prev
                    else ": keepalive\n\n"
                )
                prev = rows
                time.sleep(3)

        response = StreamingHttpResponse(updates(), content_type="text/event-stream")
        response["Cache-Control"] = "no-store"
        response["X-Accel-Buffering"] = "no"
        return response


urlpatterns = [
    path("analytics/", ConsoleAnalytics.as_view()),
    path("", Overview.as_view()),
    path("scheduled/", Schedule.as_view()),
    path("evidence/", Evidence.as_view()),
    path("summary/", Summary.as_view()),
    path("notifications/", Stream.as_view()),
]
