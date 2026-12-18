import json

from django.core.management.base import BaseCommand

from acquisition.pipeline import database, ingest
from acquisition.schema import Source


class Command(BaseCommand):
    help = "Acquire registered sources in priority order. Preview unless --write is explicit."

    def add_arguments(self, p):
        p.add_argument("--source", action="append")
        p.add_argument("--write", action="store_true")

    def handle(self, *args, **opts):
        q = {"enabled": True}
        if opts["source"]:
            q["_id"] = {"$in": opts["source"]}
        for d in database().acq_sources.find(q, {"_id": 0}).sort("verified", -1):
            result = ingest(Source.model_validate(d), not opts["write"])
            result.pop("preview")
            self.stdout.write(json.dumps(result))
