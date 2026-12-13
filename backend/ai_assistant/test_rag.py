import unittest
from datetime import date, timedelta
from types import SimpleNamespace

from ai_assistant.rag import (
    build_grounded_context,
    normalize_multilingual_query,
    retrieve_relevant_scholarships,
)


TODAY = date.today()


def make_s(**kwargs):
    defaults = {
        "id": 1,
        "title": "DAAD EPOS Masters Scholarship",
        "provider": "DAAD",
        "country": "Germany",
        "level": "Masters",
        "field": "Computer Science",
        "funding_type": "Full Funded",
        "amount": "Full tuition + stipend",
        "min_ielts": 6.5,
        "deadline": TODAY + timedelta(days=30),
        "eligibility": "IELTS 6.5 required.",
        "description": "Fully funded Masters scholarship in Germany.",
        "official_link": "https://www.daad.de/en/",
    }
    defaults.update(kwargs)
    return SimpleNamespace(**defaults)


class MultilingualRAGTests(unittest.TestCase):
    def setUp(self):
        self.scholarships = [
            make_s(id=1, title="DAAD EPOS Masters Scholarship", country="Germany", level="Masters"),
            make_s(id=2, title="Chevening Scholarship", country="UK", level="Masters"),
            make_s(
                id=3,
                title="Expired Scholarship",
                country="Germany",
                deadline=TODAY - timedelta(days=5),
            ),
        ]

    def test_bengali_query_retrieves_germany_scholarship(self):
        norm = normalize_multilingual_query("জার্মানি মাস্টার্স ফুল ফান্ডেড স্কলারশিপ")
        self.assertIn("germany", norm)
        self.assertIn("masters", norm)
        res = retrieve_relevant_scholarships("জার্মানি মাস্টার্স স্কলারশিপ", self.scholarships, top_k=3, today=TODAY)
        self.assertTrue(any(s.id == 1 for s in res))
        self.assertFalse(any(s.id == 3 for s in res))

    def test_banglish_query_retrieves_uk_scholarship(self):
        res = retrieve_relevant_scholarships("UK masters scholarship", self.scholarships, top_k=3, today=TODAY)
        self.assertTrue(any(s.id == 2 for s in res))

    def test_empty_or_unmatched_query(self):
        self.assertEqual(retrieve_relevant_scholarships("", self.scholarships), [])
        self.assertEqual(retrieve_relevant_scholarships("zzzzunrelated999", self.scholarships), [])

    def test_grounded_context_and_citations(self):
        ctx, citations = build_grounded_context([self.scholarships[0]])
        self.assertIn("[1] DAAD EPOS Masters Scholarship", ctx)
        self.assertIn("https://www.daad.de/en/", ctx)
        self.assertEqual(len(citations), 1)
        self.assertEqual(citations[0]["index"], 1)
        self.assertEqual(citations[0]["official_link"], "https://www.daad.de/en/")


if __name__ == "__main__":
    unittest.main()
