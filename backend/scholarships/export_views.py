from rest_framework import permissions, views

from .exports import build_export_response
from .models import Scholarship


class ScholarshipExportView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        fmt = request.query_params.get("export_format", "csv")
        qs = Scholarship.objects.all().order_by("-id")
        country = request.query_params.get("country")
        level = request.query_params.get("level")
        if country:
            qs = qs.filter(country__icontains=country)
        if level:
            qs = qs.filter(level__icontains=level)

        records = [
            {
                "id": s.id,
                "title": s.title,
                "provider": s.provider,
                "country": s.country,
                "level": s.level,
                "deadline": str(s.deadline or ""),
                "amount": s.amount,
            }
            for s in qs[:500]
        ]
        columns = ["id", "title", "provider", "country", "level", "deadline", "amount"]
        return build_export_response(records, columns, fmt, "ScholarConnect Scholarships", "scholarships_export")


class AdminDataQualityExportView(views.APIView):
    permission_classes = [permissions.IsAdminUser]

    def get(self, request):
        fmt = request.query_params.get("export_format", "json")
        qs = Scholarship.objects.all()[:500]
        records = []
        for s in qs:
            issues = []
            if not s.deadline:
                issues.append("missing_deadline")
            if not s.official_link:
                issues.append("missing_official_link")
            if issues:
                records.append({"id": s.id, "title": s.title, "issues": ", ".join(issues)})
        columns = ["id", "title", "issues"]
        return build_export_response(records, columns, fmt, "Admin Data Quality Report", "data_quality_report")
