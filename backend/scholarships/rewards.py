"""Scholarship moderation rules shared by all clients."""
import re
import unicodedata
from urllib.parse import parse_qsl, urlencode, urlsplit

from rest_framework.exceptions import ValidationError
from accounts.models import Profile
from .models import Scholarship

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
    query = sorted((k, v) for k, v in parse_qsl(parts.query)
                   if not k.lower().startswith("utm_") and k.lower() not in {"fbclid", "gclid"})
    return host + parts.path.rstrip("/") + "?" + urlencode(query)


def label(value):
    return re.sub(r"[\W_]+", "", unicodedata.normalize("NFKC", value or "").casefold())


def check_unique(item):
    source = source_key(item.official_link)
    if not source:
        raise ValidationError({"error": "An official scholarship URL is required for approval."})
    title, provider = label(item.title), label(item.provider)
    for other in Scholarship.objects.filter(status="active").values("official_link", "title", "provider"):
        same_title = title and title == label(other["title"])
        if (source == source_key(other["official_link"]) or
                (same_title and provider and provider == label(other["provider"]))):
            raise ValidationError({"error": "Already published. Reject as duplicate without a penalty."})
    return source


def adjust_points(user, delta):
    profile = user.get_profile()
    for _ in range(10):
        balance = profile.scholar_points
        if Profile.objects.filter(pk=profile.pk, scholar_points=balance).update(scholar_points=balance + delta):
            return delta
        profile.refresh_from_db()
    raise ValidationError({"error": "Balance changed during review. Retry."})
