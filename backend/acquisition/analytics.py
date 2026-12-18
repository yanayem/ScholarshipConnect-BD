"""Staff-only UTC calendar cohorts, without personal or transaction identifiers."""

from datetime import timedelta

from django.contrib.auth.models import User
from django.utils import timezone
from pymongo.errors import PyMongoError
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import Profile
from ai_assistant.models import AIChatMessage
from applications.models import SavedScholarship, ScholarshipApplication
from community.models import MentorshipSession
from notifications.models import Notification
from payments.models import Payment
from scholarships.models import Scholarship
from webhooks.models import WebhookDelivery

from .pipeline import database


def distribution(field):
    return [
        {
            "$group": {
                "_id": {"$ifNull": ["$" + field, "Unknown"]},
                "value": {"$sum": 1},
            }
        },
        {"$sort": {"value": -1, "_id": 1}},
        {"$limit": 10},
    ]


def report(db, days, now, compact=False):
    start = now.replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(
        days=days - 1
    )
    timeline = {(start + timedelta(days=i)).date().isoformat(): {} for i in range(days)}
    charts = {}
    totals = {}

    def cohort(key, model, stamp="created_at", fields=None, where=None, summary=None):
        low, high = start, now
        date = "$" + stamp
        if stamp in ("started", "record.extracted_at"):
            low, high = start.isoformat(), now.isoformat()
            date = {"$toDate": date}
        if stamp == "timestamp":
            low, high = start.timestamp(), now.timestamp()
            date = {"$toDate": {"$multiply": [1000, date]}}
        facets = {
            "daily": [
                {
                    "$group": {
                        "_id": {"$dateToString": {"date": date, "format": "%Y-%m-%d"}},
                        "count": {"$sum": 1},
                    }
                }
            ]
        }
        if not compact:
            facets.update(
                {title: distribution(field) for title, field in (fields or {}).items()}
            )
            if summary:
                facets["summary"] = summary
        table = model if isinstance(model, str) else model._meta.db_table
        query = {stamp: {"$gte": low, "$lte": high}, **(where or {})}
        data = next(
            db[table].aggregate([{"$match": query}, {"$facet": facets}], maxTimeMS=6000)
        )
        counts = {r["_id"]: r["count"] for r in data.pop("daily")}
        totals[key] = sum(counts.values())
        for day, row in timeline.items():
            row[key] = counts.get(day, 0)
        extra = data.pop("summary", [])
        for title, groups in data.items():
            charts[title] = [
                {
                    "name": str(g["_id"])
                    if g["_id"] not in ("", None)
                    else "Unspecified",
                    "value": g["value"],
                }
                for g in groups
            ]
        return extra

    cohort("Users", User, "date_joined")
    cohort(
        "Scholarships",
        Scholarship,
        fields={
            "Award status": "status",
            "Destination countries": "country",
            "Degree levels": "level",
            "Providers": "provider",
            "Academic fields": "field",
        },
    )
    cohort(
        "Applications",
        ScholarshipApplication,
        where={"status": {"$nin": ["Saved", "saved"]}},
        fields={
            "Application status": "status",
            "Application route": "application_type",
        },
    )
    cohort("Saves", SavedScholarship)
    output = {"days": days, "asOf": now.isoformat(), "totals": totals, "charts": charts}
    if not compact:
        cohort("Profiles", Profile, fields={"Student levels": "academic_level"})
        cohort("Mentors", Profile, where={"is_mentor": True})
        cohort("Mentorships", MentorshipSession, fields={"Mentorship status": "status"})
        cohort("Questions", AIChatMessage, where={"is_user": True})
        cohort(
            "Notifications",
            Notification,
            fields={"Notification read status": "is_read"},
        )
        money = cohort(
            "Payments",
            Payment,
            fields={"Payment status": "status", "Payment methods": "payment_method"},
            summary=[
                {"$match": {"status": "COMPLETED"}},
                {
                    "$group": {
                        "_id": "$currency",
                        "amount": {"$sum": {"$toDecimal": "$amount"}},
                    }
                },
            ],
        )
        output["revenue"] = [
            {"currency": row["_id"] or "Unknown", "amount": str(row["amount"])}
            for row in money
        ]
        cohort("Deliveries", WebhookDelivery, fields={"Webhook outcomes": "status"})
        cohort(
            "Runs",
            "acq_runs",
            "started",
            {"Acquisition methods": "method", "Run outcomes": "state"},
        )
        cohort(
            "Observations",
            "acq_records",
            "record.extracted_at",
            {"Review status": "state", "Quality flags": "record.quality"},
        )
        metrics = cohort(
            "AI calls",
            "acq_metrics",
            "timestamp",
            {
                "AI providers": "provider",
                "Model calls": "model",
                "AI success": "success",
            },
            summary=[
                {
                    "$group": {
                        "_id": None,
                        "meanMs": {"$avg": "$duration_ms"},
                        "input": {"$sum": "$input_tokens"},
                        "output": {"$sum": "$output_tokens"},
                        "cost": {"$sum": "$estimated_cost_usd"},
                    }
                }
            ],
        )
        output["ai"] = metrics[0] if metrics else None
    output["series"] = [{"date": day, **row} for day, row in timeline.items()]
    return output


class ConsoleAnalytics(APIView):
    permission_classes = (IsAdminUser,)

    def get(self, request):
        days = request.query_params.get("days", "30")
        if days not in ("7", "30", "90", "365"):
            return Response({"error": "Choose 7, 30, 90 or 365 days."}, status=400)
        try:
            data = report(
                database(),
                int(days),
                timezone.now(),
                request.query_params.get("compact") == "1",
            )
        except (PyMongoError, RuntimeError):
            return Response(
                {"error": "Analytics unavailable. Check MongoDB and retry."}, status=503
            )
        return Response(data, headers={"Cache-Control": "private, no-store"})
