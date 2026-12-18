import unittest
from datetime import date
from types import SimpleNamespace
from unittest.mock import patch

from .conversation import reply


def award(i, title):
    return SimpleNamespace(
        id=i,
        pk=i,
        title=title,
        min_ielts=6.5,
        min_cgpa=None,
        level="Masters",
        provider="",
        country="",
        field="",
        amount="",
        description="Research grant",
        eligibility="",
        deadline=date(2035, 4, 22),
    )


@patch("acquisition.dense.search", return_value=None)
class ConversationTests(unittest.TestCase):
    def setUp(self):
        self.rows = [award(1, "Delta Fellowship"), award(2, "North Award")]
        self.history = [{"role": "student", "text": "Delta Fellowship er IELTS koto?"}]

    def ask(self, q, h=None):
        return reply(q, h or [], lambda: self.rows, lambda p: "Unsupported [9]")

    def test_social(self, _):
        for q in ("Hi!", "ধন্যবাদ", "kemon acho?", "tumi ki manush?"):
            text, refs = reply(q, [], self.fail, self.fail)
            self.assertTrue(text)
            self.assertFalse(refs)

    def test_followup(self, _):
        text, refs = self.ask("এটার ডেডলাইন কবে?", self.history)
        self.assertIn("২২ এপ্রিল ২০৩৫", text)
        self.assertEqual(refs[0]["id"], 1)

    def test_banglish(self, _):
        self.assertIn("6.5 lagbe", self.ask(self.history[0]["text"])[0])

    def test_ambiguity(self, _):
        self.history.append(
            {"role": "assistant", "text": "Delta Fellowship and North Award"}
        )
        self.assertFalse(self.ask("deadline?", self.history)[1])
        self.assertFalse(self.ask("deadline?")[1])

    def test_expired(self, _):
        self.rows[0].deadline = date(2001, 1, 1)
        self.assertFalse(self.ask("deadline?", self.history)[1])

    def test_no_hallucinated_reference(self, _):
        self.assertNotIn("[9]", self.ask("Delta Fellowship details")[0])

    def test_language_prompt(self, _):
        def model(prompt):
            self.assertIn("natural Banglish", prompt)
            self.assertIn("recent_turns", prompt)
            return "Eta research grant. [1]"

        self.assertEqual(
            reply("Delta Fellowship ki?", self.history, lambda: self.rows, model)[0],
            "Eta research grant. [1]",
        )
