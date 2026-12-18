"""Run only on a fresh loopback mongod. No database deletion or production calls."""

import json
import os
import statistics
import subprocess
import sys
import time
import uuid
from datetime import date
from importlib.metadata import version
from pathlib import Path


def bench():
    import django
    from django.conf import settings
    from django.core.management import call_command

    os.environ["DJANGO_SETTINGS_MODULE"] = "core.settings"
    os.environ["USE_SQLITE_FOR_TESTS"] = "False"
    os.environ["DATABASE_NAME"] = "phase2_test_" + uuid.uuid4().hex[:12]
    os.environ["MONGODB_URI"] = (
        "mongodb://127.0.0.1:27992/?serverSelectionTimeoutMS=2500"
    )
    django.setup()
    from types import SimpleNamespace

    from rest_framework.test import APIClient

    from acquisition.pipeline import build, database, ingest, register, review
    from acquisition.schema import Source
    from scholarships.models import Scholarship

    from .fixtures import source

    assert settings.DATABASES["default"]["CLIENT"]["host"] == os.environ["MONGODB_URI"]
    assert database().name == os.environ["DATABASE_NAME"]
    call_command("migrate", "scholarships", interactive=False, verbosity=0)
    call_command("migrate", "webhooks", interactive=False, verbosity=0)
    gold = [
        {
            "title": "Delta Fellowship",
            "provider": "Delta University",
            "country": "United Kingdom",
            "level": "Masters",
            "funding": "Fully Funded",
            "deadline": "2032-05-01",
            "ielts": 6.5,
            "application_url": "https://awards.example/apply-a",
            "description": "River research",
        },
        {
            "title": "মেঘনা বৃত্তি",
            "provider": "মেঘনা বিশ্ববিদ্যালয়",
            "country": "Bangladesh",
            "level": "Masters",
            "funding": "Fully Funded",
            "deadline": "2032-06-02",
            "ielts": None,
            "application_url": "https://awards.example/apply-b",
            "description": "জলবায়ু গবেষণা",
        },
    ]
    results = {
        "date": date.today().isoformat(),
        "fixture": "phase2_tests/fixtures.py",
        "reference": gold,
        "runtime": {
            k: version(k)
            for k in [
                "beautifulsoup4",
                "scrapy",
                "playwright",
                "pydantic",
                "pypdf",
                "openpyxl",
                "pymongo",
            ]
        },
        "methods": {},
    }
    for method in ["beautifulsoup", "scrapy", "playwright"]:
        src = source(method)
        register(src)
        start = time.perf_counter()
        items = json.loads(
            subprocess.check_output(
                [sys.executable, "-m", "phase2_tests.fixtures", method], timeout=90
            )
        )
        elapsed = round((time.perf_counter() - start) * 1000)
        dry = ingest(src, True, items=items, probe=False)
        assert not database().acq_runs.find_one({"_id": dry["_id"]})
        print(method, dry["stats"], dry["errors"], flush=True)
        records = [build(src, x, False) for x in items]
        hits = sum(d[k] == v for d, g in zip(records, gold) for k, v in g.items())
        assert (
            hits == 18
            and len(records) == 2
            and records[1]["requirements"]["ielts"] == "not_applicable"
        ), records
        write = ingest(src, False, items=items, probe=False)
        repeat = ingest(src, False, items=items, probe=False)
        assert repeat["stats"]["duplicates"] == 2
        assert not write["event_errors"], write["event_errors"]
        results["methods"][method] = {
            "input_count": 2,
            "valid": len(records),
            "invalid": dry["stats"].get("invalid", 0),
            "success_rate": len(records) / 2,
            "correct_fields": hits,
            "checked_fields": 18,
            "field_accuracy": hits / 18,
            "completeness": statistics.mean(d["completeness"] for d in records),
            "acquisition_ms": elapsed,
            "write_ms": write["elapsed_ms"],
            "write_stats": write["stats"],
            "repeat_duplicates": repeat["stats"]["duplicates"],
            "repeat_ms": repeat["elapsed_ms"],
            "tokens": 0,
            "llm_cost_usd": 0,
        }
        if method == "beautifulsoup":
            rid = write["preview"][0]["_id"]
            assert (
                database().acq_records.find_one({"_id": rid})["record"]["evidence"][
                    "title"
                ]
                == gold[0]["title"]
            )
            from unittest.mock import patch

            # The reserved fixture host has no DNS. Only substitute its DNS check, never the database.
            with patch("acquisition.pipeline.address", return_value="192.0.2.1"):
                assert review(rid, "approve", 1)["state"] == "published"
            try:
                review(rid, "approve", 1)
            except ValueError:
                pass
            else:
                raise AssertionError("double approval")
            assert Scholarship.objects.count() == 1
            assert database().acq_records.find_one({"_id": rid})["record"][
                "verified_at"
            ]
    if "--public" in sys.argv:
        for method in ["beautifulsoup", "scrapy"]:
            src = Source(
                name="Chevening Bangladesh",
                method=method,
                terms_approved=True,
                verified=True,
                url="https://www.chevening.org/scholarship/bangladesh/",
                selectors={"title": "h1", "description": "h2"},
            )
            result = ingest(src, False)
            print(result["stats"], result["errors"], flush=True)
            saved = result["preview"][0]["record"] if result["preview"] else None
            results["methods"][method]["public"] = {
                "url": src.url,
                "stats": result["stats"],
                "elapsed_ms": result["elapsed_ms"],
                "title": saved and saved["title"],
                "hash": saved and saved["content_hash"],
            }
            assert (
                result["stats"].get("valid", 0) + result["stats"].get("duplicates", 0)
                == 1
            )
    from acquisition.collect import static
    from acquisition.llm import PROVIDERS
    from acquisition.network import Fetch

    from .fixtures import transport

    configured = any(os.getenv(env) for env, _, _ in PROVIDERS.values())
    if "--llm" in sys.argv and configured:
        src = source("llm")
        register(src)
        start = time.perf_counter()
        items = list(static(src, Fetch(src, transport)))
        elapsed = round((time.perf_counter() - start) * 1000)
        valid = [build(src, x, False) for x in items if "fields" in x]
        by_url = {d["source_url"]: d for d in valid}
        hits = sum(
            by_url.get("https://awards.example/" + suffix, {}).get(k, object()) == v
            for suffix, ref in zip(("a", "b"), gold)
            for k, v in ref.items()
        )
        write = ingest(src, False, items=items, probe=False)
        repeat = ingest(src, False, items=items, probe=False)
        results["methods"]["llm"] = {
            "input_count": 2,
            "valid": len(valid),
            "invalid": 2 - len(valid),
            "success_rate": len(valid) / 2,
            "correct_fields": hits,
            "checked_fields": 18,
            "field_accuracy": hits / 18,
            "completeness": statistics.mean(d["completeness"] for d in valid)
            if valid
            else None,
            "acquisition_ms": elapsed,
            "write_stats": write["stats"],
            "repeat_duplicates": repeat["stats"].get("duplicates", 0),
            "successful_call_usage": [x.get("usage") for x in items if "fields" in x],
            "estimated_cost_usd": None,
        }
    else:
        results["methods"]["llm"] = {
            "status": "BLOCKED",
            "reason": "No authorized provider key"
            if not configured
            else "Explicit --llm opt-in required",
            "tokens": None,
            "estimated_cost_usd": None,
            "accuracy": None,
        }
    client = APIClient()
    from django.test import override_settings

    from webhooks.security import sign_payload

    schedule = "/api/acquisition/scheduled/"
    with override_settings(ACQUISITION_SIGNING_SECRET=uuid.uuid4().hex):
        timestamp = int(time.time())
        signed = sign_payload(settings.ACQUISITION_SIGNING_SECRET, timestamp, b"{}")

        def trigger(sig):
            return client.post(
                schedule,
                b"{}",
                content_type="application/json",
                HTTP_X_WEBHOOK_TIMESTAMP=str(timestamp),
                HTTP_X_WEBHOOK_SIGNATURE=sig,
            ).status_code

        assert trigger("") == 401
        assert trigger(signed) == 200
        assert trigger(signed + " ") == 409
    client.force_authenticate(
        user=SimpleNamespace(is_authenticated=True, is_staff=True, pk=1, id=1)
    )
    resp = client.get("/api/acquisition/")
    assert resp.status_code == 200 and resp.data["analytics"]["active"] == 1
    assert client.get("/api/acquisition/evidence/?q=river").data["citations"]
    assert client.get("/api/scholarships/export/?export_format=xlsx").status_code == 200
    results["mongo"] = {
        "database": database().name,
        "observations": database().acq_records.count_documents({}),
        "published": Scholarship.objects.count(),
        "runs": database().acq_runs.count_documents({}),
    }
    print(results["mongo"])
    Path("../EXTRACTION_BENCHMARK_RESULTS.json").write_text(
        json.dumps(results, ensure_ascii=False, indent=2) + "\n"
    )


if __name__ == "__main__":
    bench()
