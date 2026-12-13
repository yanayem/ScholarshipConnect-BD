# AI Builders Competition — MCP Submission Evidence

## 1. Custom MCP Server Built

- **Server Name:** `ScholarshipConnect-BD`
- **Server Purpose:** Read-only Model Context Protocol server exposing verified scholarship discovery, mandatory eligibility checking, 100-point IELTS-based Matchmaker ranking, upcoming deadline tracking, and funding detail retrieval.
- **Repository:** `https://github.com/yanayem/ScholarshipConnect-BD` (`mcp_server/`)
- **SDK:** Official Python MCP SDK `mcp==2.3.0` (`MCPServer` from `mcp.server.mcpserver`)
- **Exposed Surface:** **6 Tools**, **2 Resources**, **3 Prompts**

### Tool Inventory (6 Read-Only Tools)
1. `search_scholarships` — Search active scholarships with optional filters (`query`, `destination_country`, `academic_level`, `field_of_study`, `funding_type`, `limit`).
2. `get_scholarship_details` — Retrieve verified scholarship details, eligibility requirements, funding info, deadlines, and official links by `scholarship_id`.
3. `check_eligibility` — Validate student eligibility (`cgpa`, `cgpa_scale`, `ielts_score`, `academic_level`, `field_of_study`, `nationality`) against mandatory requirements, returning `Eligible`, `Not Eligible`, or `Verification Required`.
4. `match_scholarships` — Rank active scholarships using the 100-point IELTS-based hybrid Matchmaker (`IELTS 20 + Country 25 + Field 25 + Level 15 + TF-IDF 15`) with separated eligibility status.
5. `get_upcoming_deadlines` — Return upcoming scholarship deadlines within `days_ahead`, excluding expired scholarships and flagging rolling/unknown deadlines.
6. `get_funding_details` — Return verified funding coverage flags (tuition, living allowance, airfare, health insurance) without fabricating missing data.

### Transports & Security
- **Supported Transports:** `stdio` (default, local), `streamable-http` (disabled by default; requires `MCP_REMOTE_ENABLED=true` and `MCP_REMOTE_AUTH_TOKEN`).
- **Authentication & Permission Boundaries:** Read-only public scholarship endpoints only; no database writes, payments, admin actions, or private student profile exposure.
- **Execution Evidence:** `python -m unittest mcp_server.test_mcp_server -v` — **Ran 8 tests in 1.796s — OK** (verified `mcp.list_tools()`, `mcp.list_resources()`, `mcp.list_prompts()`, all 6 tools, input validation, and timeout/401 error handling).
- **Third-Party MCP Servers Used:** None claimed; all development in this session used local workspace tools.
- **Cross-Project Reuse:** Project-specific to ScholarshipConnect-BD.
