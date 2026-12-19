"""Scholarship moderation rules shared by all clients."""

import re
import unicodedata
from urllib.parse import parse_qsl, urlencode, urlsplit

from rest_framework.exceptions import ValidationError
from accounts.models import Profile


AWARD = 200
PENALTY = 300


def source_key(url):
    try:
        parts = urlsplit(url.strip())
        host = (parts.hostname or "").lower().removeprefix("www.")
    except ValueError:
        return ""
    if not host or parts.scheme not in ("http", "https"):
        return ""
    query = sorted(
        (k, v)
        for k, v in parse_qsl(parts.query)
        if not k.lower().startswith("utm_") and k.lower() not in {"fbclid", "gclid"}
    )
    return host + parts.path.rstrip("/") + "?" + urlencode(query)


def label(value):
    return "".join(
        c
        for c in unicodedata.normalize("NFKC", value or "").casefold()
        if c.isalnum() or unicodedata.category(c).startswith("M")
    )


def check_unique(item):
    source = source_key(item.official_link)
    if not source:
        raise ValidationError(
            {"error": "An official scholarship URL is required for approval."}
        )
    from .duplicates import cycle, find_matches, record

    row = record(item)
    if find_matches(row, exact_only=True)["matches"]:
        raise ValidationError(
            {"error": "Already published. Reject as duplicate without a penalty."}
        )
    prefix = cycle(row) + ":" if cycle(row) else ""
    identity = (
        f"{label(item.provider)}:{label(item.title)}"
        if label(item.provider)
        else source
    )
    return prefix + source, prefix + identity


def adjust_points(user, delta):
    profile = user.get_profile()
    for _ in range(10):
        balance = profile.scholar_points
        if Profile.objects.filter(pk=profile.pk, scholar_points=balance).update(
            scholar_points=balance + delta
        ):
            return delta
        profile.refresh_from_db()
    raise ValidationError({"error": "Balance changed during review. Retry."})
