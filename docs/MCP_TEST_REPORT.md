# MCP Test Report

- **Command:** `PYTHONPATH="d:\ScholarshipConnect-BD;d:\ScholarshipConnect-BD\backend"; python -m unittest mcp_server.test_mcp_server -v`
- **Result:** **Ran 8 tests in 1.796s — OK**
- **Verified:** Tool/resource/prompt discovery (`6` tools, `2` resources, `3` prompts), `search_scholarships` + limit, `get_scholarship_details` valid/invalid IDs, `check_eligibility` (Eligible / Not Eligible / Verification Required / invalid IELTS), `match_scholarships` (100-pt IELTS, expired excluded), `get_upcoming_deadlines`, `get_funding_details`, and backend timeout/401 handling.
