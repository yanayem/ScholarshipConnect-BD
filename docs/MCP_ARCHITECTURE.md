# MCP Architecture — ScholarshipConnect-BD

The `mcp_server/` module exposes read-only scholarship discovery, eligibility checking, and 100-point IELTS-based Matchmaker capabilities over the Model Context Protocol (`mcp==2.3.0`, `MCPServer`).

- `mcp_server/client.py` communicates with the Django REST API (`/api/scholarships/`) via `httpx` with bounded timeouts (`10.0s`).
- `mcp_server/server.py` reuses `backend/ai_assistant/matchmaker.py` directly—no duplicated scoring or NLP logic.
