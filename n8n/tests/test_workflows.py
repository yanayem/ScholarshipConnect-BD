import json
import os
import unittest


WORKFLOW_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "workflows")


class N8NWorkflowValidationTests(unittest.TestCase):
    def test_all_five_workflows_valid_json_and_no_secrets(self):
        files = sorted(f for f in os.listdir(WORKFLOW_DIR) if f.endswith(".json"))
        self.assertEqual(len(files), 5)
        for fname in files:
            path = os.path.join(WORKFLOW_DIR, fname)
            with open(path, "r", encoding="utf-8") as fh:
                raw = fh.read()
            data = json.loads(raw)
            self.assertIn("name", data)
            self.assertIn("nodes", data)
            self.assertIn("connections", data)
            self.assertGreaterEqual(len(data["nodes"]), 2)
            self.assertFalse(data.get("active", True), f"{fname} should be inactive by default")
            self.assertNotIn("sk-", raw)
            self.assertNotIn("AIza", raw)


if __name__ == "__main__":
    unittest.main()
