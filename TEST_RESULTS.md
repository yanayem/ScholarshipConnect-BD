# Test Results

| Suite | Command | Result |
| :--- | :--- | :--- |
| Django System Check | `.\backend\venv\Scripts\python.exe backend\manage.py check` | **0 issues** |
| MCP + n8n Suites | `python -m unittest mcp_server/test_mcp_server.py mcp_server/test_mcp_http_security.py n8n/tests/test_workflows.py -v` | **15/15 passed** |
| Payment Security | `.\backend\venv\Scripts\python.exe backend\payments\test_payment_security.py -v` | **4/4 passed** |
| Phase 1 (Webhooks, Exports, AI Metrics) | `.\backend\venv\Scripts\python.exe backend\tests_phase1.py -v` | **4/4 passed** |
| Web TypeScript Check | `cd web; npx tsc --noEmit` | **0 errors** |
