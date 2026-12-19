import os
from unittest import skipUnless
from unittest.mock import patch

from django.contrib.auth.models import User
from django.test import TestCase
from rest_framework.test import APIClient

from .models import Scholarship
from .rewards import check_unique


class DuplicateTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create(username="contributor")
        self.client.force_authenticate(self.user)
        self.url = "/api/scholarships/duplicates/"
        self.item = Scholarship.objects.create(
            title="Chevening Scholarship",
            provider="UK",
            deadline="2026-11-10",
            official_link="https://www.example.org/grant/",
            status="active",
        )

    def lookup(self, **data):
        res = self.client.post(self.url, data, format="json")
        self.assertEqual(res.status_code, 200, res.data)
        return res.data["matches"]

    def test_year_and_url(self):
        payload = dict(
            title="Other wording",
            official_link="https://example.org/grant?utm_medium=abc#apply",
        )
        self.assertTrue(self.lookup(**payload)[0]["exact"])
        self.assertEqual(
            self.client.post("/api/scholarships/", payload).status_code, 400
        )
        payload["deadline"] = "2027-09-10"
        self.assertFalse(self.lookup(**payload))
        result = self.client.post("/api/scholarships/", payload)
        self.assertEqual(result.status_code, 201, result.data)
        new = Scholarship.objects.get(pk=result.data["id"])
        self.assertTrue(check_unique(new)[0].startswith("2027:"))

    def test_language(self):
        self.assertFalse(self.lookup(title="চেভেনিং বৃত্তি ২০২৬")[0]["exact"])
        self.assertFalse(self.lookup(title="চেভেনিং বৃত্তি ২০২৭"))

    def test_permissions(self):
        self.item.status = "pending"
        self.item.save()
        self.assertFalse(self.lookup(title=self.item.title))
        self.user.is_staff = True
        self.assertEqual(self.lookup(title=self.item.title)[0]["status"], "pending")
        self.assertFalse(self.lookup(title=self.item.title, id=self.item.pk))
        self.client.force_authenticate(None)
        self.assertIn(
            self.client.post(self.url, {"title": "grant"}).status_code, (401, 403)
        )

    @patch("acquisition.dense.search", side_effect=RuntimeError)
    def test_model_failure(self, _):
        self.assertFalse(self.lookup(title="Unrelated project"))

    @skipUnless(os.environ.get("RAG_MODEL_DIR"), "Needs local E5")
    def test_real_multilingual(self):
        self.item.title = "Japanese Government Scholarship for Higher Education"
        self.item.provider = "Japan"
        self.item.save()
        match = self.lookup(title="জাপান সরকারের উচ্চশিক্ষা বৃত্তি")[0]
        self.assertEqual(match["reason"], "Similar meaning")
        self.assertFalse(match["exact"])
