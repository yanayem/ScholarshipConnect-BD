# ScholarshipConnect-BD MCP Server

- **MCP SDK:** `mcp==2.3.0` (`MCPServer` from `mcp.server.mcpserver`)
- **Transports:** `stdio` (default), `streamable-http` (disabled by default; requires `MCP_REMOTE_ENABLED=true` and `MCP_REMOTE_AUTH_TOKEN`)
- **Tools (6):** `search_scholarships`, `get_scholarship_details`, `check_eligibility`, `match_scholarships`, `get_upcoming_deadlines`, `get_funding_details`
- **Resources (2):** `scholarconnect://info/platform`, `scholarconnect://info/ielts-policy`
- **Prompts (3):** `scholarship_discovery_prompt`, `eligibility_assessment_prompt`, `personalized_matching_prompt`

## Startup
```bash
PYTHONPATH=".;backend" python -m mcp_server.server
```

## Run Tests
```bash
PYTHONPATH=".;backend" python -m unittest mcp_server.test_mcp_server -v
```
