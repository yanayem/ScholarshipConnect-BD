import os
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from acquisition.retrieval import cited_answer, grounded, retrieve


def award(pk, title, description):
    return SimpleNamespace(
        id=pk,
        pk=pk,
        title=title,
        description=description,
        provider="",
        country="",
        deadline=None,
        amount="",
        field="",
        level="",
        eligibility="",
        status="active",
    )


class RagTests(unittest.TestCase):
    def setUp(self):
        self.farm = award(
            1, "Agriculture", "Farm science and crop cultivation research"
        )
        self.health = award(2, "Medicine", "Oncology and cancer treatment training")
        self.records = [self.farm, self.health]

    def test_structured_requirements(self):
        self.health.min_ielts = 6.5
        _, refs = retrieve("IELTS", [self.health])
        self.assertEqual(refs[0]["excerpt"], "Minimum IELTS: 6.5")
        self.assertNotIn("CGPA", refs[0]["excerpt"])

    @patch("acquisition.dense.search", side_effect=RuntimeError)
    def test_fallback(self, _search):
        info = {}
        _, refs = retrieve("Oncology", self.records, diagnostics=info)
        self.assertEqual(info["mode"], "lexical")
        self.assertEqual(refs[0]["id"], 2)
        self.assertIn("[1] Medicine", cited_answer("Oncology", "Wrong [9]", refs))
        self.assertEqual(cited_answer("Oncology", "Evidence [1]", refs), "Evidence [1]")
        self.assertNotIn("[1]", cited_answer("Other", "Wrong [1]", []))

    @unittest.skipUnless(os.getenv("RAG_MODEL_DIR"), "Requires E5 ONNX files")
    def test_live_dense(self):
        for q, expected in [
            ("কৃষি গবেষণার জন্য বৃত্তি", 1),
            ("ক্যান্সার চিকিৎসা", 2),
            ("medical education", 2),
        ]:
            ctx, refs = grounded(q, self.records)
            self.assertEqual(refs[0]["id"], expected)
            self.assertIn(refs[0]["excerpt"], ctx)
            self.assertEqual(refs[0]["retrieval"], "semantic")
        self.health.status = "pending"
        self.assertNotIn(2, [r["id"] for r in retrieve("Oncology", self.records)[1]])
        self.assertFalse(retrieve("cars for sale", self.records)[1])
