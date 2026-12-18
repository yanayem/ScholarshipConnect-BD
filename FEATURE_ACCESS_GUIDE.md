# ScholarConnect feature access guide

## Local setup

Use Python 3.12, MongoDB 7 on loopback, Node 20.19+ and a disposable Firebase project. Set backend environment variables from `backend/.env.example`, including a private SECRET_KEY, MONGODB_URI pointing only to the test instance, a fresh DATABASE_NAME and USE_SQLITE_FOR_TESTS=False. Use the project's existing Firebase credentials for that test project only. Set `NEXT_PUBLIC_API_URL=http://127.0.0.1:8000/api` and the matching public Firebase settings in `web/.env.local` before starting Next. The web client has a hosted default, so check the browser network destination before writing. Permit the local frontend origin in Django.

1. From backend in a virtual environment run `python -m pip install -r requirements.txt`, `python -m playwright install chromium`, `python manage.py migrate`, then `python manage.py runserver 127.0.0.1:8000`. An installed Chromium binary can be selected via ACQUISITION_CHROMIUM. Run real browser sources as a non-root user with a working Chromium sandbox.
2. In web install the locked dependencies and run `npm run dev`. Sign in with an account mapped to a Django staff user. Complete the existing admin verification at http://localhost:3000/admin/login and open **Admin → Data operations**. Select a tab below. Staff access is also checked by Django. API paths below are relative to http://127.0.0.1:8000.
3. For a credential-free extraction demonstration follow the [verification commands](SCRAPER_VERIFICATION_MATRIX.md). They use an isolated database and controlled examples. Never point the application at production to test review or callbacks.

## Administrator tabs

All eight load `GET /api/acquisition/` with a Firebase bearer token. Refresh reloads current data. The screenshots are real Chromium captures of the Next page component with an isolated test identity and local request bridge to Django and MongoDB. The records include controlled benchmark data. Neither Firebase login nor the full admin layout was exercised in this harness. No sample data is hardcoded in the dashboard.

| Tab and exact URL | How to demonstrate | Additional API and verification |
|---|---|---|
| [Data acquisition](http://localhost:3000/admin/data/acquisition) · [capture](docs/phase2/acquisition.png) | Enter a permitted public HTTPS source, name and method. For a detail page leave listing empty and use selectors such as `{"title":"h1","description":"main p"}`. For listings supply an anchor selector, next link or load-more button. Check terms only after permission review. Save, dry run, inspect errors and preview, then stage for review. For document sources choose the matching local file before running. | POST /api/acquisition/ with action register or run. Registration, multipart CSV preview and staging returned 200. URL and method determine the registration key. Disable an old source when changing either. |
| [Quality & review](http://localhost:3000/admin/data/quality) · [capture](docs/phase2/quality.png) | Open original source, expand evidence and compare changes. Reject unusable data. Only confirm Verify & publish after checking facts and distinctness. Correct errors upstream and ingest again. | POST /api/acquisition/ action review. Rejection tested by API. One approval and repeat refusal tested at service level with fixture DNS substituted. |
| [Workflow monitor](http://localhost:3000/admin/data/workflows) · [capture](docs/phase2/workflows.png) | Enable scheduling for a permitted source, run workflow 05 as described below, refresh and inspect counts, elapsed time and errors in the latest 50 runs. | POST /api/acquisition/scheduled/ from n8n. Manual CLI trigger returned 200. Monitor shows Django ingestion history, not n8n engine health. |
| [Knowledge graph](http://localhost:3000/admin/data/graph) · [capture](docs/phase2/graph.png) | Choose an active award, inspect provider, country and level, then click another award sharing a value if available. Click the title to open details. | Overview graph, first 500 active rows. Rendered with one active award. Multi-award traversal unverified. These are MongoDB field relationships, without Neo4j or Graph RAG. |
| [Advanced analytics](http://localhost:3000/admin/data/analytics) · [capture](docs/phase2/analytics.png) | Compare active count, missing links and deadlines and top 20 values per group. Refresh after approval. | Overview analytics computed from Django records. Rendered with local data. No warehouse required. |
| [AI performance](http://localhost:3000/admin/data/models) · [capture](docs/phase2/models.png) | Inspect provider configuration, follow the acquisition link and choose a preferred provider for an LLM source. Stage a permitted page and return to inspect recent calls. | Overview providers and metrics, up to 100 calls. Configure GROQ_API_KEY, GEMINI_API_KEY or OPENROUTER_API_KEY on the server. No-key state rendered. Key presence does not test connectivity. Missing usage or prices can produce zero estimates. No paid inference verified. |
| [Webhooks](http://localhost:3000/admin/data/webhooks) · [capture](docs/phase2/webhooks.png) | Enter your controlled HTTPS receiver and signing secret (24+ characters). The form subscribes to all five ingestion and quality events. Keep dry run enabled, stage a record, refresh deliveries and disable the endpoint after testing. Retry failed live deliveries only when safe. | GET/POST /api/webhooks/endpoints/ and GET /api/webhooks/deliveries/, POST /api/webhooks/deliveries/{id}/retry/. Creation 201, DRY_RUN delivery and disable 200 verified. No external live delivery tested. |
| [Export & reports](http://localhost:3000/admin/data/exports) · [capture](docs/phase2/exports.png) | Optionally filter by country and level, choose format and download. | GET /api/scholarships/export/?country=&level=&export_format=csv. CSV, JSON, XLSX and PDF returned 200 and downloaded in Chromium. The existing export endpoint retains its own authenticated access policy. |

## Signed-in users

| Navigation and URL | Steps | API and verification |
|---|---|---|
| Notifications · http://localhost:3000/notifications | Open the feed, wait for Live, generate an authorized test notification and select Mark all read. Allow streaming through the proxy. | GET /api/acquisition/notifications/ and PATCH /api/notifications/{id}/read/. A stored user notification appeared in the first SSE frame. Browser reconnect and mark-read flow unverified. |
| Scholarships · http://localhost:3000/scholarships | Expand Search supporting passages, enter a phrase from an active award and follow the evidence link. | GET /api/acquisition/evidence/?q=river. Returned a matching local citation. |
| Scholarships → Matchmaker · http://localhost:3000/scholarships/matchmaker and AI tools → Matchmaker · http://localhost:3000/ai-tools/matchmaker | Run the normal matching flow, expand Search supporting passages, search a condition and compare the quoted text with the award. | Same evidence GET with optional &id={award}. Supplementary retrieval leaves eligibility scoring intact. API verified, both complete browser flows pending. |
| AI tools → Support bot · http://localhost:3000/ai-tools/support-bot | Configure a supported AI provider. Ask about a specific scholarship and follow returned citations on the new reply. | POST /api/ai/live-support/. Retrieval exercised separately. Live generated answers blocked by missing credentials. |

## Operator demonstrations

- **Workflow 05**. Set the same private ACQUISITION_SIGNING_SECRET in Django and n8n. Set SCHOLARCONNECT_API_URL to the local Django base ending in /api as reachable from n8n. Permit crypto in the trusted n8n code node via NODE_FUNCTION_ALLOW_BUILTIN=crypto. Import n8n/workflows/05_registered_acquisition.json in the local n8n editor (normally http://localhost:5678), keep inactive, then execute manually. Only enabled scheduled registrations run. The six-hour timer needs activation and was not observed. Keep access to workflow editing and execution data restricted.
- **Batch CLI**. From backend use `python manage.py acquire --source ID` with a registration ID from the overview. Repeat --source for multiple sources. Omission selects every enabled source. Add --write only to stage. A preview still accesses the network and can consume model credit.
- **MCP**. Install the project MCP requirements and set SCHOLARCONNECT_API_URL=http://127.0.0.1:8000/api. From the project root run `python -m mcp_server.server` via an MCP stdio client. List tools and call `scholarship_data_quality` with an empty object. Discovery returned seven tools and the new tool returned three counts via GET /api/acquisition/summary/ (200). This public summary contains aggregate counts only.

## Hybrid RAG update

Follow [local E5 and Qdrant setup](docs/RAG_LOCAL.md) to enable semantic search for the four signed-in interfaces above. The same routes now support keyword, semantic and combined matches. A local database probe verified numbered extractive chat responses without hosted credentials.

## Platform analytics for staff

1. Run npm ci in web to install Recharts. Use the local Django, MongoDB and staff login setup above. No new database migration is required for these charts.
2. Visit http://localhost:3000/admin for the compact daily activity graph. Open **Analytics** in the staff sidebar or **All analytics** to visit http://localhost:3000/admin/analytics.
3. Select 7, 30, 90 or 365 UTC calendar days including the partial current day. Pick a metric and switch between area, line and bar charts. Hover for exact counts. Use the category buttons below to inspect breakdowns and the refresh icon for a fresh read.
4. Daily CSV exports all trend columns for the selected range. Print / PDF opens the browser print dialog for the displayed report. Use the links below the charts for the active catalog and relationship graph.
5. The staff-only endpoint is GET /api/acquisition/analytics/?days=30 with optional &compact=1. The analysis counts existing records created in the interval, grouped by their current attributes. Changes to older records do not count as new events. Completed payment amounts are separated by currency. Retained chat questions exclude deleted messages. AI costs are estimates with incomplete pricing and usage coverage.

[Desktop capture](docs/phase2/platform-analytics.png) · [Mobile capture](docs/phase2/platform-analytics-mobile.png)

Local checks used a test identity and a disposable MongoDB database with actual Django responses. All four API intervals returned 200. Chromium exercised the full analytics page, category buttons, chart modes and a seven-day CSV containing seven data rows. The mobile check used a 390 px viewport. Firebase login, print output, populated payment and AI cost charts, and the complete console shell were not exercised in this browser test.
