"""Append-only observations in the configured Mongo database, with explicit publication."""

import json
import logging
import re
import time
import uuid
from collections import Counter
from functools import lru_cache

from django.conf import settings
from pydantic import ValidationError
from pymongo import MongoClient
from pymongo.errors import DuplicateKeyError
from rapidfuzz.fuzz import ratio

from scholarships.models import Scholarship
from webhooks.services import dispatch_webhook_event

from .collect import collect
from .network import Fetch, address
from .schema import FIELDS, Award, canonical, digest, now

log = logging.getLogger(__name__)


@lru_cache
def database():
    cfg = settings.DATABASES["default"]
    if cfg["ENGINE"] != "djongo":
        raise RuntimeError("MongoDB required")
    return MongoClient(**cfg["CLIENT"], serverSelectionTimeoutMS=5000, tz_aware=True)[
        cfg["NAME"]
    ]


def register(src):
    key = digest(src.method + " " + src.url)
    database().acq_sources.update_one(
        {"_id": key}, {"$set": src.model_dump()}, upsert=True
    )
    return key


def norm(x):
    return re.sub(r"[\W_]+", " ", str(x or "").casefold()).strip()


def identity(d):
    return digest(
        json.dumps(
            [
                norm(d.get(k))
                for k in ("title", "provider", "country", "deadline", "level", "field")
            ]
        )
    )


def existing():
    for s in (
        Scholarship.objects.all()
        .values(
            "id",
            "title",
            "provider",
            "country",
            "level",
            "field",
            "deadline",
            "official_link",
        )
        .iterator()
    ):
        try:
            url = canonical(s["official_link"])
        except ValueError:
            url = ""
        yield {
            **s,
            "deadline": str(s["deadline"] or ""),
            "source_url": url,
            "application_url": url,
            "ref": "scholarship:" + str(s["id"]),
        }
    for item in database().acq_records.find(
        {"state": {"$ne": "rejected"}}, {"record": 1}
    ):
        yield {**item["record"], "ref": item["_id"]}


def candidate(d, pool):
    for other in pool:
        common = all(
            norm(d[k]) and norm(d[k]) == norm(other.get(k))
            for k in ("provider", "country")
        )
        title = ratio(norm(d["title"]), norm(other["title"]))
        same_date = bool(d.get("deadline") and d["deadline"] == other.get("deadline"))
        same_link = bool(
            {d["source_url"], d.get("application_url")}.intersection(
                {other.get("source_url"), other.get("application_url")}
            )
            - {None, ""}
        )
        if (
            (same_link and title >= 70)
            or (common and title >= 87)
            or (same_date and title >= 95)
            or (title >= 92 and d["content_hash"] == other.get("content_hash"))
        ):
            return {
                "ref": other["ref"],
                "title": other["title"],
                "same_link": same_link,
                "same_deadline": same_date,
                "similarity": round(title, 1),
                "changes": [k for k in FIELDS if k in other and other[k] != d[k]],
            }
    return None


def build(src, item, probe=True):
    fields = item["fields"]
    if not fields.keys() <= set(FIELDS):
        raise ValueError("Unexpected columns")
    evidence = item.get("evidence") or {
        k: str(v) for k, v in fields.items() if v is not None
    }
    a = Award(
        **fields,
        method=src.method,
        source_url=item["url"],
        content_hash=item["content_hash"],
        evidence=evidence,
        reference=item.get("reference"),
        confidence=item.get("confidence"),
    )
    if not src.verified:
        a.warnings.append("unverified_source")
    if a.quality == "expired":
        a.warnings.append("expired")
    if not a.deadline:
        a.warnings.append("missing_deadline")
    if not a.funding or not src.verified or src.method == "llm":
        a.warnings.append("unverified_funding")
    if a.cgpa is not None and not a.scale:
        a.warnings.append("unknown_cgpa_scale")
    if src.method == "llm":
        a.warnings.append("verify_model_evidence")
        if (a.confidence or 0) < 0.8:
            a.warnings.append("low_confidence")
    if re.search(r"(?i)applications? (?:are )?closed|আবেদন বন্ধ", a.description or ""):
        a.warnings.append("applications_closed")
    if not a.application_url:
        a.warnings.append("missing_application_url")
    elif probe:
        try:
            target = src.model_copy(update={"url": a.application_url})
            if not a.application_url.startswith(
                "https://" + src.url.split("/")[2] + "/"
            ):
                raise ValueError("external")
            status = Fetch(target).get(a.application_url, method="HEAD")[0]
            if status >= 400:
                a.warnings.append("broken_application_url")
            elif status != 200:
                a.warnings.append("link_needs_review")
        except Exception:  # noqa: BLE001 - Unreachable links require human review.
            a.warnings.append("link_needs_review")
    else:
        a.warnings.append("link_needs_review")
    return a.model_dump(mode="json")


def event(kind, run, extra):
    try:
        dispatch_webhook_event(kind, {"run": run, **extra}, idempotency_key=run + kind)
    except Exception as exc:  # noqa: BLE001 - Delivery errors cannot undo staging.
        log.warning("event=%s failed=%s", kind, type(exc).__name__)
        return kind


def ingest(src, dry=True, upload=None, items=None, probe=True):
    if not src.enabled:
        raise ValueError("Source disabled")
    db = database()
    key = digest(src.method + " " + src.url)
    run = uuid.uuid4().hex
    stats = Counter()
    start = time.monotonic()
    output = {
        "_id": run,
        "source": src.name,
        "source_id": key,
        "method": src.method,
        "started": now().isoformat(),
        "dry": dry,
        "errors": [],
        "stats": {},
        "state": "running",
    }
    preview = []
    seen = set()

    def failure(e, i):
        stats["invalid"] += 1
        reason = type(e).__name__
        if isinstance(e, ValidationError):
            reason = ", ".join(
                ".".join(map(str, x["loc"])) + " " + x["type"] for x in e.errors()
            )[:300]
        elif isinstance(e, ValueError) and str(e) in [
            "No configured provider returned grounded JSON",
            "Disallowed URL",
            "No records",
            "Suspicious instructions",
            "Unsupported document",
            "Conflicting ielts",
            "Unexpected columns",
            "Invalid document size",
            "Malformed or unsafe document",
            "Detail unavailable",
        ]:
            reason = str(e)
        output["errors"].append({"item": i, "reason": reason})

    if not dry:
        db.acq_runs.insert_one(output.copy())
    try:
        pool = list(existing())
        for i, item in enumerate(
            items if items is not None else collect(src, upload, record=not dry), 1
        ):
            stats["received"] += 1
            try:
                if "error" in item:
                    raise ValueError("Detail unavailable")
                d = build(src, item, probe)
                rid = digest(
                    json.dumps(
                        [
                            d["source_url"],
                            d["reference"],
                            d["requirements"],
                            {k: d[k] for k in FIELDS},
                        ],
                        sort_keys=True,
                    )
                )
                if rid in seen or db.acq_records.find_one({"_id": rid}, {"_id": 1}):
                    stats["duplicates"] += 1
                    if not dry:
                        db.acq_records.update_one(
                            {"_id": rid},
                            {
                                "$addToSet": {
                                    "methods": src.method,
                                    "observations": {
                                        "hash": d["content_hash"],
                                        "method": src.method,
                                    },
                                },
                                "$set": {"last_seen": d["extracted_at"]},
                            },
                        )
                    continue
                seen.add(rid)
                match = candidate(d, pool)
                if match:
                    d["warnings"].append("possible_duplicate")
                    if set(match["changes"]) & {
                        "cgpa",
                        "ielts",
                        "nationality",
                        "alternative_language",
                    }:
                        d["warnings"].append("conflicting_requirements")
                    stats["candidates"] += 1
                record = {
                    "_id": rid,
                    "source_id": key,
                    "record": d,
                    "state": "review",
                    "match": match,
                    "run": run,
                    "methods": [src.method],
                    "observations": [{"hash": d["content_hash"], "method": src.method}],
                    "usage": item.get("usage"),
                    "model_provider": item.get("provider_name"),
                }
                if not dry:
                    try:
                        db.acq_records.insert_one(record.copy())
                    except DuplicateKeyError:
                        stats["duplicates"] += 1
                        continue
                pool.append({**d, "ref": rid})
                stats["valid"] += 1
                if d["warnings"]:
                    stats["warnings"] += 1
                if d["quality"] == "expired":
                    stats["expired"] += 1
                if len(preview) < 10:
                    preview.append(record)
            except Exception as exc:  # noqa: BLE001 - Record extraction failures per item.
                failure(exc, i)
        if not stats["received"]:
            raise ValueError("No records")
    except Exception as exc:  # noqa: BLE001 - Persist the terminal run state on collector failure.
        failure(exc, stats["received"] + 1)
    output.update(
        stats=dict(stats),
        elapsed_ms=round((time.monotonic() - start) * 1000),
        state=("partial" if stats["received"] > stats["invalid"] else "failed")
        if stats["invalid"]
        else "complete",
    )
    if not dry:
        kinds = [
            "ingestion.failed" if output["state"] == "failed" else "ingestion.completed"
        ]
        if stats["valid"]:
            kinds.append("ingestion.validated")
        if stats["duplicates"] or stats["candidates"]:
            kinds.append("ingestion.duplicate")
        if stats["warnings"] or stats["invalid"]:
            kinds.append("data_quality.alert")
        output["event_errors"] = [
            err for kind in kinds if (err := event(kind, run, dict(stats)))
        ]
        db.acq_runs.replace_one({"_id": run}, output)
    log.info("ingestion run=%s state=%s counts=%s", run, output["state"], dict(stats))
    return {**output, "preview": preview}


def review(rid, decision, user_id, distinct=False):
    db = database()
    query = {"_id": rid, "state": "review"}
    audit = {"reviewer": user_id, "reviewed_at": now().isoformat()}
    if decision == "reject":
        if not db.acq_records.update_one(
            query, {"$set": {**audit, "state": "rejected"}}
        ).modified_count:
            raise ValueError("Already reviewed")
        return {"state": "rejected"}
    item = db.acq_records.find_one(query)
    if not item or decision != "approve":
        raise ValueError("No pending record")
    d = item["record"]
    a = Award.model_validate(d)
    if (
        not a.deadline
        or a.deadline < now().date()
        or not a.application_url
        or {"broken_application_url", "applications_closed"}.intersection(a.warnings)
    ):
        raise ValueError(
            "Resolve missing, expired or broken application details at source"
        )
    from urllib.parse import urlsplit

    address(urlsplit(a.application_url).hostname)
    if len(a.application_url) > 200:
        raise ValueError("URL too long for scholarship")
    if a.cgpa is not None and not a.scale:
        raise ValueError("Missing CGPA scale")
    if item["match"] and not distinct:
        raise ValueError("Confirm a distinct program or reject")
    # Never overwrite an existing record. A second reviewer cannot claim the same observation.
    if not db.acq_records.update_one(
        query, {"$set": {**audit, "state": "publishing"}}
    ).modified_count:
        raise ValueError("Review already claimed")
    try:
        if any(
            identity(d) == identity(x)
            for x in existing()
            if x["ref"].startswith("scholarship:")
        ):
            raise ValueError("Existing scholarship")
        db.acq_publications.insert_one({"_id": identity(d), "record": rid})
    except (DuplicateKeyError, ValueError):
        db.acq_records.update_one({"_id": rid}, {"$set": {"state": "review"}})
        raise ValueError("Duplicate program")
    s = Scholarship.objects.create(
        title=a.title,
        description=a.description or "",
        provider=a.provider or "",
        country=a.country or "",
        field=a.field or "",
        level=a.level or "",
        amount=a.funding or "",
        min_cgpa=round(4 * a.cgpa / a.scale, 2) if a.cgpa is not None else None,
        min_ielts=a.ielts,
        official_link=a.application_url,
        deadline=a.deadline,
        status="active",
        eligibility=" | ".join(
            f"{k}: {v}" for k, v in a.evidence.items() if k in a.requirements
        ),
    )
    update = {
        "state": "published",
        "scholarship_id": s.pk,
        "record.verified_at": audit["reviewed_at"],
        "record.quality": "verified",
    }
    for k in a.requirements:
        if getattr(a, k) is not None:
            update["record.requirements." + k] = "confirmed"
    db.acq_records.update_one({"_id": rid}, {"$set": update})
    return {"state": "published", "id": s.pk}
