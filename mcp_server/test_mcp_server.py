import asyncio
import unittest
from datetime import date, timedelta
import httpx

from mcp_server import server as server_module
from mcp_server.client import BackendAPIError, ScholarshipBackendClient
from mcp_server.server import (
    check_eligibility,
    get_funding_details,
    get_scholarship_details,
    get_upcoming_deadlines,
    match_scholarships,
    mcp,
    search_scholarships,
)


TODAY = date.today()
UPCOMING_DATE = (TODAY + timedelta(days=20)).strftime("%Y-%m-%d")
EXPIRED_DATE = (TODAY - timedelta(days=10)).strftime("%Y-%m-%d")

SAMPLE_SCHOLARSHIPS = [
    {
        "id": 1,
        "title": "DAAD EPOS Masters Scholarship",
        "provider": "DAAD",
        "country": "Germany",
        "level": "Masters",
        "field": "Computer Science",
        "funding_type": "Full Funded",
        "amount": "Full tuition + monthly stipend + airfare + health insurance",
        "min_cgpa": 3.0,
        "min_ielts": 6.5,
        "deadline": UPCOMING_DATE,
        "eligibility": "IELTS 6.5 required. Minimum CGPA 3.0.",
        "description": "Fully funded Masters scholarship in Germany for Computer Science.",
        "official_link": "https://www.daad.de/en/",
    },
    {
        "id": 2,
        "title": "Expired Opportunity",
        "provider": "Old Org",
        "country": "UK",
        "level": "PhD",
        "field": "Engineering",
        "funding_type": "Partial Funded",
        "amount": "Partial waiver",
        "min_cgpa": 3.5,
        "min_ielts": 7.0,
        "deadline": EXPIRED_DATE,
        "eligibility": "IELTS 7.0 required.",
        "description": "Expired scholarship.",
        "official_link": "https://example.org/expired",
    },
    {
        "id": 3,
        "title": "Open Global Research Fellowship",
        "provider": "Global Trust",
        "country": "Canada",
        "level": "Masters",
        "field": "All Fields",
        "funding_type": "Full Funded",
        "amount": "Full tuition",
        "min_cgpa": None,
        "min_ielts": None,
        "deadline": None,
        "eligibility": "No IELTS required.",
        "description": "Rolling fellowship.",
        "official_link": "https://example.org/global",
    },
]


def make_mock_client():
    def handler(request: httpx.Request) -> httpx.Response:
        path = request.url.path
        if path.endswith("/scholarships/"):
            return httpx.Response(200, json=SAMPLE_SCHOLARSHIPS)
        for item in SAMPLE_SCHOLARSHIPS:
            if path.endswith(f"/scholarships/{item['id']}/"):
                return httpx.Response(200, json=item)
        return httpx.Response(404, json={"detail": "Not found"})

    return ScholarshipBackendClient(
        base_url="http://testserver/api",
        transport=httpx.MockTransport(handler),
    )


class MCPServerTests(unittest.TestCase):
    def setUp(self):
        self.client = make_mock_client()
        server_module._default_client = self.client

    def test_mcp_discovery_tools_resources_prompts(self):
        tools = asyncio.run(mcp.list_tools())
        tool_names = {t.name for t in tools}
        self.assertEqual(
            tool_names,
            {
                "scholarship_data_quality",
                "search_scholarships",
                "get_scholarship_details",
                "check_eligibility",
                "match_scholarships",
                "get_upcoming_deadlines",
                "get_funding_details",
            },
        )
        resources = asyncio.run(mcp.list_resources())
        self.assertEqual(len(resources), 2)
        prompts = asyncio.run(mcp.list_prompts())
        self.assertEqual(len(prompts), 3)

    def test_search_scholarships_and_limit(self):
        res = search_scholarships(destination_country="Germany", limit=1)
        self.assertEqual(res["count"], 1)
        self.assertEqual(res["scholarships"][0]["id"], 1)

        empty = search_scholarships(query="NonExistentXYZ")
        self.assertEqual(empty["count"], 0)

    def test_get_scholarship_details_valid_and_invalid(self):
        details = get_scholarship_details(1)
        self.assertEqual(details["title"], "DAAD EPOS Masters Scholarship")
        self.assertEqual(details["min_ielts"], 6.5)

        with self.assertRaises(ValueError):
            get_scholarship_details(-5)
        with self.assertRaises(BackendAPIError):
            get_scholarship_details(999)

    def test_check_eligibility_cases(self):
        ok = check_eligibility(1, cgpa=3.6, ielts_score=7.0)
        self.assertEqual(ok["eligibility_status"], "Eligible")

        fail_cgpa = check_eligibility(1, cgpa=2.5, ielts_score=7.0)
        self.assertEqual(fail_cgpa["eligibility_status"], "Not Eligible")

        missing_ielts = check_eligibility(1, cgpa=3.6, ielts_score=None)
        self.assertEqual(missing_ielts["eligibility_status"], "Verification Required")

        with self.assertRaises(ValueError):
            check_eligibility(1, cgpa=3.6, ielts_score=6.3)

    def test_match_scholarships_excludes_expired(self):
        res = match_scholarships(
            academic_level="Masters",
            field_of_study="Computer Science",
            preferred_countries=["Germany"],
            skills=["python"],
            ielts_score=7.0,
            cgpa=3.6,
            limit=10,
        )
        ids = [r["scholarship_id"] for r in res["recommendations"]]
        self.assertNotIn(2, ids)
        self.assertIn(1, ids)
        self.assertLessEqual(res["recommendations"][0]["match_score"], 100.0)

    def test_get_upcoming_deadlines(self):
        res = get_upcoming_deadlines(days_ahead=30)
        ids = [d["id"] for d in res["deadlines"]]
        self.assertIn(1, ids)
        self.assertIn(3, ids)
        self.assertNotIn(2, ids)

    def test_get_funding_details(self):
        res = get_funding_details(1)
        self.assertTrue(res["tuition_coverage_mentioned"])
        self.assertTrue(res["living_allowance_mentioned"])
        self.assertTrue(res["airfare_mentioned"])
        self.assertTrue(res["health_insurance_mentioned"])

    def test_backend_timeout_and_unauthorized(self):
        def timeout_handler(request):
            raise httpx.ReadTimeout("timed out")

        server_module._default_client = ScholarshipBackendClient(
            base_url="http://testserver/api",
            transport=httpx.MockTransport(timeout_handler),
        )
        with self.assertRaises(BackendAPIError):
            search_scholarships()

        def unauth_handler(request):
            return httpx.Response(401, json={"detail": "Unauthorized"})

        server_module._default_client = ScholarshipBackendClient(
            base_url="http://testserver/api",
            transport=httpx.MockTransport(unauth_handler),
        )
        with self.assertRaises(BackendAPIError):
            get_scholarship_details(1)


if __name__ == "__main__":
    unittest.main()
