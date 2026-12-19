"""Only deterministic matches can block publication. Similarity is advisory."""

import logging
import re
import unicodedata
from difflib import SequenceMatcher

from acquisition import dense
from .models import Scholarship
from .rewards import label, source_key

FIELDS = ("id", "title", "provider", "official_link", "deadline", "status")
DIGITS = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")
ALIASES = {
    "বৃত্তি": "scholarship",
    "স্কলারশিপ": "scholarship",
    "শিক্ষাবৃত্তি": "scholarship",
    "চেভেনিং": "chevening",
    "ইরাসমাস": "erasmus",
    "মুন্ডুস": "mundus",
    "কমনওয়েলথ": "commonwealth",
    "জাপান": "japan",
    "মেক্সট": "mext",
    "স্নাতকোত্তর": "masters",
    "ফেলোশিপ": "fellowship",
    "গবেষণা": "research",
    "সরকার": "government",
    "সরকারি": "government",
    "বাংলাদেশ": "bangladesh",
}


def cycle(row):
    years = re.findall(r"(?<!\d)20\d{2}(?!\d)", row["title"].translate(DIGITS))
    if years:
        return years[0]
    date = str(row.get("deadline") or "")
    return date[:4] if re.fullmatch(r"20\d\d-\d\d-\d\d", date) else ""


def tokens(title):
    text = unicodedata.normalize("NFC", title).casefold().translate(DIGITS)
    words = re.findall(r"[a-z]+|[\u0980-\u09e3]+", text)
    return {ALIASES.get(w, w) for w in words} - {
        "for",
        "the",
        "in",
        "of",
        "and",
        "a",
        "scholarship",
        "scholarships",
        "program",
        "programme",
        "fully",
        "funded",
        "international",
        "students",
    }


def find_matches(row, *, staff=False, exact_only=False):
    statuses = ["active", "pending"] if staff else ["active"]
    rows = Scholarship.objects.filter(status__in=statuses).values(*FIELDS)
    year = cycle(row)
    url = source_key(row.get("official_link", ""))
    title, provider = label(row["title"]), label(row.get("provider"))
    words = tokens(row["title"])
    matches, candidates = [], []
    for other in rows:
        if row.get("id") == other["id"]:
            continue
        other_year = cycle(other)
        if year and other_year and year != other_year:
            continue
        same_url = url and url == source_key(other["official_link"])
        same_provider = provider and provider == label(other["provider"])
        same_title = title and title == label(other["title"])
        if same_url or (same_provider and same_title):
            reason = "Same official link" if same_url else "Same title and provider"
            matches.append(dict(other, reason=reason, exact=True))
            if exact_only:
                break
        elif not exact_only:
            terms = tokens(other["title"])
            overlap = words & terms
            if (
                same_title
                or (words and words == terms)
                or (overlap and len(overlap) / len(words | terms) >= 0.65)
                or (
                    same_provider
                    and len(title) >= 8
                    and SequenceMatcher(None, title, label(other["title"])).ratio()
                    >= 0.84
                )
            ):
                matches.append(dict(other, reason="Similar wording", exact=False))
            else:
                candidates.append(other)
    mode = "rules"
    if not exact_only and candidates and len(matches) < 5:

        def text(item):
            return (item["title"] + " " + (item.get("provider") or "")).strip()

        try:
            hits = dense.search(text(row), [text(item) for item in candidates])
            if hits is not None:
                mode = "multilingual"
                for index, score in hits:
                    if score >= 0.88:
                        matches.append(
                            dict(
                                candidates[index], reason="Similar meaning", exact=False
                            )
                        )
        except Exception:
            logging.getLogger(__name__).warning(
                "Duplicate embedding search unavailable"
            )
    matches.sort(key=lambda item: (not item["exact"], item["status"] != "active"))
    return {"matches": matches[:5], "mode": mode, "cycle": year}


def record(item):
    return {key: getattr(item, key) for key in FIELDS}
