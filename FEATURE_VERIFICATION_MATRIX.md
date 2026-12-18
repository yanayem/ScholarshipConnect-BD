# Feature Verification Matrix

| Feature | Source Files | Classification | Verification |
| :--- | :--- | :--- | :--- |
| MCP Server & 7 Tools | `mcp_server/server.py`, `mcp_server/test_mcp_server.py` | **INTEGRATION VERIFIED** | 8/8 passed, seven discovered at runtime |
| MCP Streamable HTTP Security | `mcp_server/security.py`, `mcp_server/test_mcp_http_security.py` | **INTEGRATION VERIFIED** | 6/6 passed |
| Payment Verification Security | `backend/payments/views.py`, `backend/payments/test_payment_security.py` | **UNIT TESTED** | 4/4 passed |
| Webhooks Module | `backend/webhooks/`, `backend/tests_phase1.py` | **INTEGRATION VERIFIED** | SSRF, HMAC, local HTTPServer delivery passed |
| Data Export (JSON/CSV/XLSX/PDF) | `backend/scholarships/exports.py`, `export_views.py` | **UNIT TESTED** | All 4 formats + formula injection + auth passed |
| AI Cost & Performance Monitoring | `backend/ai_assistant/monitoring.py` | **UNIT TESTED** | Metric recording + admin endpoint auth passed |
| n8n Workflows | `n8n/workflows/*.json`, `n8n/tests/test_workflows.py` | **PARTIALLY IMPLEMENTED** | Structural validation passed. Workflow 05 executed via local CLI. 01–04 unverified here |
| Credential Rotation | `CREDENTIAL_ROTATION_CHECKLIST.md` | **MANUAL ACTION REQUIRED** | Checklist & CI workflow created |

## Phase 2 evidence from the local working tree

See the [runtime matrix](SCRAPER_VERIFICATION_MATRIX.md), [access guide](FEATURE_ACCESS_GUIDE.md) and [test report](PHASE_2_DATA_ACQUISITION_REPORT.md). Earlier rows cover narrower Phase 1 checks. The statuses below describe only the stated scope.

| Feature | Source files | Classification | Evidence and remaining work |
|---|---|---|---|
| BeautifulSoup details, listing, pagination | backend/acquisition/collect.py | RUNTIME VERIFIED | English and Bengali fixtures and public detail |
| Scrapy spider, throttling, pipeline | backend/acquisition/spider.py | RUNTIME VERIFIED | Actual process, fixtures, public duplicate |
| Playwright dynamic listing | backend/acquisition/collect.py | RUNTIME VERIFIED | Chromium JS fixture and load more. Live sandbox pending |
| LLM grounding, repair and fallback | backend/acquisition/llm.py | UNIT TESTED | Simulated responses and literal evidence checks |
| Live model extraction and costs | backend/acquisition/llm.py | BLOCKED | Authorized key required |
| Document decoding | backend/acquisition/documents.py, file_worker.py | UNIT TESTED | Seven formats exercised. CSV also staged via API |
| Schema, normalization and review | backend/acquisition/schema.py, pipeline.py, views.py | INTEGRATION VERIFIED | MongoDB benchmark, publication and repeated ingestion. No automatic merges |
| Signed collection and replay checks | n8n/workflows/05_registered_acquisition.json, backend/acquisition/views.py | RUNTIME VERIFIED | Manual n8n to Django, unsigned 401, accepted 200, replay 409. Timer pending |
| Quality tool | mcp_server/server.py, client.py | RUNTIME VERIFIED | stdio to Django aggregate API |
| Acquisition, quality and workflow tabs | web/src/app/admin/data/[section]/page.tsx | INTEGRATION VERIFIED | Next rendering with Django responses and isolated staff auth. Full Firebase path pending |
| Relationship graph and grouped analytics | same page and backend/acquisition/views.py | INTEGRATION VERIFIED | Real ORM rows rendered. No Neo4j or warehouse claim |
| AI performance management | backend/ai_assistant/monitoring.py and admin models tab | PARTIALLY IMPLEMENTED | Key status and preferred provider UI. Live model metrics unverified |
| Webhook and export tabs | backend/webhooks/views.py, backend/scholarships/export_views.py | INTEGRATION VERIFIED | Dry-run subscription and disable, four browser downloads |
| Notification SSE | backend/acquisition/views.py, web/src/app/notifications/page.tsx | INTEGRATION VERIFIED | First authenticated frame with stored data. Full reconnect test pending |
| Contextual lexical retrieval | backend/acquisition/retrieval.py, web/src/components/Evidence.tsx | INTEGRATION VERIFIED | MongoDB citation returned. Generation, end-user browser flows and relevance evaluation pending |
| Graph RAG, Parquet persistence | No Phase 2 runtime | NOT IMPLEMENTED | Separate future dependencies and evaluation required |
| Multilingual dense and hybrid RAG | backend/acquisition/dense.py, retrieval.py and phase2_tests/test_rag.py | RUNTIME VERIFIED | E5 ONNX and embedded Qdrant plus Django evidence and extractive chat, see [runtime guide](docs/RAG_LOCAL.md). Hosted generation unverified |
