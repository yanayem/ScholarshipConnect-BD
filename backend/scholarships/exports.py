"""Data export utilities supporting JSON, CSV, XLSX, and PDF with formula-injection protection."""
import csv
import io
import json
from typing import Any, Dict, List, Sequence

from django.http import HttpResponse
from openpyxl import Workbook
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas

MAX_EXPORT_ROWS = 500
FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


def sanitize_spreadsheet_cell(value: Any) -> str:
    """Prevent CSV/XLSX formula injection by neutralizing leading formula characters."""
    if value is None:
        return ""
    text = str(value)
    if text.startswith(FORMULA_PREFIXES):
        return f"'{text}"
    return text


def build_export_response(
    records: List[Dict[str, Any]],
    columns: Sequence[str],
    fmt: str,
    title: str,
    filename_base: str,
) -> HttpResponse:
    """Render bounded records into JSON, CSV, XLSX, or PDF HttpResponse."""
    fmt = (fmt or "json").strip().lower()
    bounded = records[:MAX_EXPORT_ROWS]

    if fmt == "json":
        payload = json.dumps({"title": title, "count": len(bounded), "results": bounded}, ensure_ascii=False, default=str)
        resp = HttpResponse(payload, content_type="application/json; charset=utf-8")
        resp["Content-Disposition"] = f'attachment; filename="{filename_base}.json"'
        return resp

    if fmt == "csv":
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(columns)
        for row in bounded:
            writer.writerow([sanitize_spreadsheet_cell(row.get(col, "")) for col in columns])
        resp = HttpResponse(buf.getvalue().encode("utf-8-sig"), content_type="text/csv; charset=utf-8")
        resp["Content-Disposition"] = f'attachment; filename="{filename_base}.csv"'
        return resp

    if fmt == "xlsx":
        wb = Workbook()
        ws = wb.active
        ws.title = title[:31] or "Export"
        ws.append(list(columns))
        for row in bounded:
            ws.append([sanitize_spreadsheet_cell(row.get(col, "")) for col in columns])
        out = io.BytesIO()
        wb.save(out)
        resp = HttpResponse(
            out.getvalue(),
            content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
        resp["Content-Disposition"] = f'attachment; filename="{filename_base}.xlsx"'
        return resp

    if fmt == "pdf":
        out = io.BytesIO()
        p = canvas.Canvas(out, pagesize=letter)
        width, height = letter
        y = height - 40
        p.setFont("Helvetica-Bold", 13)
        p.drawString(40, y, title[:80])
        y -= 24
        p.setFont("Helvetica", 9)
        for idx, row in enumerate(bounded, start=1):
            line = f"{idx}. " + " | ".join(f"{col}: {str(row.get(col, ''))[:30]}" for col in columns[:5])
            p.drawString(40, y, line[:110])
            y -= 14
            if y < 40:
                p.showPage()
                p.setFont("Helvetica", 9)
                y = height - 40
        p.save()
        resp = HttpResponse(out.getvalue(), content_type="application/pdf")
        resp["Content-Disposition"] = f'attachment; filename="{filename_base}.pdf"'
        return resp

    return HttpResponse(
        json.dumps({"error": f"Unsupported export format: {fmt}"}),
        status=400,
        content_type="application/json",
    )
