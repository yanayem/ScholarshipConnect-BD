# ScholarConnect AI • Phase 2 engineering report
> Follow-up implementation: [local multilingual E5 and embedded Qdrant](docs/RAG_LOCAL.md) now extend the original lexical retrieval described below.

Local working tree based on ac797f77537d78323903cb08ae931b8f471e7d1d. No publication, deployment or production data changes. See [access guide](FEATURE_ACCESS_GUIDE.md), [method evidence](SCRAPER_VERIFICATION_MATRIX.md), [schema](DATA_SCHEMA_DOCUMENTATION.md), [quality report](DATA_QUALITY_REPORT.md), [measurements](EXTRACTION_BENCHMARK_RESULTS.json) and [feature matrix](FEATURE_VERIFICATION_MATRIX.md).

## Audit and implementation

The initial inspection found an existing Django Scholarship ORM and REST API, legacy discovery and AI extraction actions, a Next admin layout, Firebase identity, existing lexical retrieval, four n8n definitions, a read-only MCP server and Phase 1 webhook, export and monitoring code. The baseline suites passed 42 tests. Configuration and workflow definitions alone did not establish live execution. The webhook models needed an initial migration for a clean MongoDB setup. Check migration history against any pre-existing collections before rollout.

The new registered pipeline lives under backend/acquisition. Source policy is checked before retrieval. Methods share Pydantic validation, provenance, link checks, normalization, duplicate review, per-item failures and a staff-only publication gate. The existing scholarship API remains available. MongoDB is the only operational store. Staff can preview, stage and review from the web console. The acquire management command runs enabled sources, with verified sources first. Scheduling accepts only a fresh signed callback and reads enabled scheduled sources from storage. No MCP operation writes records.

## Submission evidence

1. **BeautifulSoup** extracted both fixture awards and the title of the live Chevening Bangladesh detail. Its closed call remained unpublished.
2. **Scrapy** used a separate crawler process, guarded downloader, item pipeline, robots policy, throttle, retry and duplicate handling. The public crawl recognized the earlier observation.
3. **Playwright** executed dynamic JavaScript and load more in real Chromium against controlled responses. Public browser collection still requires a sandbox-capable host.
4. **LLM assistance** has separate Groq, Gemini and OpenRouter request paths via the OpenAI-compatible protocol. A dedicated prompt, separated untrusted input, suspicious-text checks, 4800-byte source limit, 6700-byte serialized request limit and 1200 output-token cap bound each request. Two attempts per configured provider are possible. Schema validation requires literal quotes. These controls reduce risk without guaranteeing semantic correctness. Live inference was blocked. Three methods have runtime evidence. The fourth does not meet the live acceptance criterion.

The assistant now receives section-aware, variable-length passages and record context. Search and both matchmakers expose supporting evidence. The ranker combines normalized Bengali and English term overlap, rarity and reciprocal rank fusion with existing lexical ranking. This is contextual lexical retrieval. No dense vectors, semantic boundary model, Qdrant, Neo4j, Graph RAG, DuckDB, Parquet storage or neural reranking was verified. The UI uses SVG and bar charts over current application data. Notification SSE reads up to 30 user rows every three seconds over bounded connections. No Channels or Redis requirement was added.

## Verification record

Run commands from the named directory using isolated settings. Regression used USE_SQLITE_FOR_TESTS=True. The MongoDB benchmark and API checks used separate loopback-only databases. Installation resolution was checked with uv pip install --dry-run -r backend/requirements.txt.

| Directory | Command | Observed result |
|---|---|---|
| backend | `python manage.py test` | 35 passed, including 18 Phase 2 tests |
| project root | `python -m unittest mcp_server.test_mcp_server mcp_server.test_mcp_http_security` | 14 passed |
| project root | `python n8n/tests/test_workflows.py` | 1 structural test passed |
| web | `node --test src/__tests__/*.mjs` | 10 passed |
| web | `npx tsc --noEmit --incremental false` | Passed. ESLint checked changed screens and components |
| backend | `ruff check acquisition phase2_tests scholarships/management/commands/acquire.py` | Passed after import formatting |
| backend | `python -m phase2_tests.benchmark --public` | MongoDB 7.0.14, three observations, one approved fixture, eight runs. Signature denial, acceptance and replay assertions passed |

All 60 regression tests passed. Additional runtime probes below are separate from this total.

- n8n 1.76.1 on Node 20.19.5 imported workflow 05 and executed its manual trigger against local Django. HTTP 200, one valid record with warnings. Docker image setup was unavailable so the CLI was used. To repeat in a clean local n8n profile, configure the [workflow environment](FEATURE_ACCESS_GUIDE.md), wrap the JSON object in a one-element array for CLI import, run `n8n import:workflow --input=wrapped.json` and `n8n execute --id=ScholarCollect05`. Protect execution output. No timer activation or legacy workflow execution is claimed.
- MCP stdio discovery listed seven tools. scholarship_data_quality called the local HTTP summary and returned actual counts. Django API probes also exercised multipart CSV, rejection, webhook dry-run and toggle, an SSE frame, a matching passage and four export formats.
- Chromium navigated eight isolated Next tabs, captured screenshots and triggered four nonempty downloads. Checks included a 390-pixel viewport. The harness routed GETs to actual DRF responses with forced test authentication. It did not cover Firebase, the complete admin shell, browser write paths or a production build.

## Security and next release checks

Use only approved public pages. Terms approval is a human attestation. The collector checks robots, same-origin public HTTPS, DNS results, explicit time and byte limits, retries and pacing. Direct HTTP connects to a checked address. A configured egress proxy must independently block private destinations. Redirects, cross-origin assets and protected sources may fail by design. The legacy import endpoints remain separate and require their own review. Restrict outbound network access and avoid sensitive data in uploaded material or model prompts.

Before production use, test Firebase roles and the complete Next application, confirm migrations on a restored staging database, verify live provider responses and expenses, test browser isolation, then observe scheduled executions with controlled receivers. Inspect Djongo schema warnings and reconcile interrupted publications before retries. Move slow collection off request workers and benchmark concurrent SSE connections before increasing traffic. No competition points or production readiness are asserted.
