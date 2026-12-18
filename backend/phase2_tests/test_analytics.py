from datetime import UTC, datetime
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from django.test import SimpleTestCase
from rest_framework.test import APIClient

from acquisition.analytics import report


class AnalyticsTests(SimpleTestCase):
    url = "/api/acquisition/analytics/"

    def test_staff_only(self):
        c = APIClient()
        self.assertIn(c.get(self.url).status_code, (401, 403))
        c.force_authenticate(
            SimpleNamespace(pk=7, is_authenticated=True, is_staff=False)
        )
        self.assertEqual(c.get(self.url).status_code, 403)

    @patch("acquisition.analytics.database", side_effect=RuntimeError)
    def test_validation_and_storage_errors(self, db):
        c = APIClient()
        c.force_authenticate(
            SimpleNamespace(pk=7, is_authenticated=True, is_staff=True)
        )
        self.assertEqual(c.get(self.url, {"days": "-1"}).status_code, 400)
        db.assert_not_called()
        self.assertEqual(c.get(self.url).status_code, 503)

    def test_utc_zero_fill(self):
        db = MagicMock()
        db.__getitem__.return_value.aggregate.side_effect = lambda *_, **kw: iter(
            [{"daily": [{"_id": "2026-01-01", "count": 3}]}]
        )
        data = report(db, 7, datetime(2026, 1, 2, 16, tzinfo=UTC), compact=True)
        self.assertEqual(data["series"][0]["date"], "2025-12-27")
        self.assertEqual(data["series"][-1]["Users"], 0)
        self.assertEqual(data["series"][-2]["Users"], 3)
        self.assertEqual(data["totals"]["Users"], 3)
        self.assertNotIn("Payments", data["totals"])
