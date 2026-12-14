# Phase 0: Critical Security and Infrastructure Remediation Report

- **Initial Repository Commit:** `eeeb10d089b946ebfb6e866a52e0c6b1f0e5412` (`eeeb10d` on `main`)
- **Date:** 2026-12-14
- **Scope:** Repository security audit, MCP Streamable HTTP hardening, payment verification security, database migration investigation, reproducible environment setup, and regression testing.

---

## Executive Summary

| Area | Classification | Summary |
| :--- | :--- | :--- |
| **Task 1: Repository Security Audit** | **RESOLVED AND VERIFIED** (with **MANUAL ACTION REQUIRED** for rotation) | `backend.zip` (containing `backend/.env` and `backend/firebase-service-account.json`) was tracked in Git; untracked via `git rm --cached backend.zip` and added sanitized `backend/.env.example`. Exposed credentials require manual rotation. |
| **Task 2: Secure MCP Streamable HTTP** | **RESOLVED AND VERIFIED** | Added `MCPStreamableHTTPSecurityMiddleware` (Bearer token auth with `hmac.compare_digest`, Origin validation, read-only enforcement, sliding-window rate limiting, timeout handling, and sanitized audit logging). Verified with 6 HTTP security integration tests + 8 existing MCP tests. |
| **Task 3: Payment Verification Security** | **RESOLVED AND VERIFIED** | Gated all mock/simulated payments behind `DEBUG=True` and `ALLOW_MOCK_PAYMENTS=True`, added authentication & ownership checks to `BKashExecutePaymentView`, idempotency checks, and server-side SSLCommerz `val_id` validation. Verified with 4 unit tests. |
| **Task 4: Database Migration & Compatibility** | **BLOCKED** | Identified exact root cause: Djongo 1.3.6 (`sql2mongo`) fails on `ALTER TABLE "ai_assistant_aichatmessage" ADD COLUMN "_id" objectId NOT NULL PRIMARY KEY`, and SQLite fails on `table new__ai_assistant_aichatmessage has no column named _id`. Requires architectural approval to squash/re-baseline `ai_assistant` migrations or migrate off Djongo. |
| **Task 5: Reproducible Dev Environment** | **RESOLVED AND VERIFIED** | Added `backend/.env.example` and pinned `mcp_server/requirements.txt`. Verified Python 3.11.0, Node v22.21.0, npm 11.5.2, and Django system check (`0` issues). |
| **Task 6: Regression Testing** | **PARTIALLY RESOLVED** | MCP (8/8), MCP HTTP Security (6/6), n8n (1/1), Payment Security (4/4), and Web TypeScript (`tsc --noEmit`) all passed. Full `manage.py test` against Djongo remains blocked by Task 4. |

---

## 1. Repository Security Audit (Task 1)

### Findings
- **Tracked Archive with Secrets (`backend.zip`):** `backend.zip` (95,458,645 bytes) was tracked in Git at commit `eeeb10d` despite being listed in `.gitignore`. Inspection of its zip index revealed it contained:
  - `backend/.env`
  - `backend/firebase-service-account.json`
  - `backend/venv/`
- **Remediation Applied:**
  - Untracked `backend.zip` from Git index (`git rm --cached backend.zip`).
  - Created sanitized `backend/.env.example` documenting all required environment variables without secret values.

### Credentials Requiring Manual Rotation (**MANUAL ACTION REQUIRED**)
Because `backend.zip` was committed to Git history, the following credentials must be rotated/revoked manually:
1. `SECRET_KEY` (Django)
2. `MONGODB_URI` (MongoDB database user password / connection string)
3. `FIREBASE_SERVICE_ACCOUNT_KEY` (`backend/firebase-service-account.json` private key)
4. `OPENROUTER_API_KEY`
5. `GEMINI_API_KEY`
6. `GROQ_API_KEY`
7. `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET`
8. `EMAIL_USER` / `EMAIL_PASS`
9. `SCHOLARSHIP_API_KEY` and `PARSE_BOT_API_KEY`
10. `STRIPE_PUBLISHABLE_KEY` and `STRIPE_SECRET_KEY`

---

## 2. Secure MCP Streamable HTTP (Task 2)

### Implemented Fixes
- **`mcp_server/config.py`**: Added `MCP_HTTP_HOST`, `MCP_HTTP_PORT`, `MCP_ALLOWED_ORIGINS`, `MCP_RATE_LIMIT_REQUESTS`, `MCP_RATE_LIMIT_WINDOW_SECONDS`, and `MCP_READ_ONLY` (default `true`).
- **`mcp_server/security.py`**: Implemented `SlidingWindowRateLimiter` and `MCPStreamableHTTPSecurityMiddleware` enforcing:
  - Origin validation (`403 Forbidden` for disallowed origins)
  - Bearer token authentication using `hmac.compare_digest` (`401 Unauthorized` for missing/invalid tokens)
  - Read-only HTTP method enforcement (`403 Forbidden` for mutating methods like `PUT`)
  - Sliding-window per-IP rate limiting (`429 Too Many Requests`)
  - Async request timeout handling (`504 Gateway Timeout`)
  - Sanitized audit logging (`method`, `path`, `client_ip`, `status`, `duration_ms`; no tokens logged)
- **`mcp_server/server.py`**: Added `create_secured_http_app()` and updated `main()` to serve the secured ASGI app via `uvicorn` when `MCP_TRANSPORT=streamable-http` and `MCP_REMOTE_ENABLED=true` + `MCP_REMOTE_AUTH_TOKEN` are set.

### Verification
- `python -m unittest mcp_server/test_mcp_server.py -v`: **8/8 passed** (all 6 MCP tools, resources, prompts, error handling).
- `python -m unittest mcp_server/test_mcp_http_security.py -v`: **6/6 passed** (missing token -> 401, invalid token -> 401, disallowed origin -> 403, `PUT` in read-only mode -> 403, rate limit -> 429, valid authenticated `initialize` -> 200).

---

## 3. Payment Verification Security (Task 3)

### Implemented Fixes
- **`backend/core/settings.py`**: Added `STRIPE_WEBHOOK_SECRET`, `ALLOW_MOCK_PAYMENTS` (default `False`), `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASS`, and `SSLCOMMERZ_SANDBOX`.
- **`backend/payments/views.py`**:
  - Restricted all mock/simulated payment flows (`StripePaymentIntentView` fallback, `BKashExecutePaymentView`, `CheckoutView` instant-complete methods) to `_allow_mock_payments()` (`DEBUG=True` AND `ALLOW_MOCK_PAYMENTS=True`).
  - Changed `BKashExecutePaymentView` from `AllowAny` to `IsAuthenticated`, added `payment.user == request.user` ownership validation, amount validation, and idempotency (`payment.status == 'COMPLETED'` short-circuit).
  - Hardened `PaymentSuccessView` (SSLCommerz) to require `tran_id` and `val_id`, verify `val_id` against the SSLCommerz Validation API, validate `status` (`VALID`/`VALIDATED`), `tran_id`, `amount`, and `currency` (`BDT`), and enforce idempotency.

### Verification
- `.\backend\venv\Scripts\python.exe backend\payments\test_payment_security.py -v`: **4/4 passed**.

---

## 4. Database Migration and Compatibility (Task 4)

### Environment Versions
- **Django:** `3.2.25`
- **Djongo:** `1.3.6`
- **PyMongo:** `3.13.0`

### Exact Root Cause
Running `.\backend\venv\Scripts\python.exe manage.py test ai_assistant` against an isolated test database fails during migration execution:
- **Djongo 1.3.6 error:**
  `djongo.exceptions.SQLDecodeError: Keyword: PRIMARY | Sub SQL: ALTER TABLE "ai_assistant_aichatmessage" ADD COLUMN "_id" objectId NOT NULL PRIMARY KEY`
- **SQLite (`USE_SQLITE_FOR_TESTS=True`) error:**
  `sqlite3.OperationalError: table new__ai_assistant_aichatmessage has no column named _id`

Djongo's `sql2mongo` parser does not support `ALTER TABLE ... ADD COLUMN "_id" objectId NOT NULL PRIMARY KEY`, and SQLite cannot remake the table with Djongo's `_id` `ObjectIdField` migration.

### Status & Recommendation (**BLOCKED**)
Per Phase 0 rules (no destructive changes, no faking migrations, no architectural replacement without approval), production data and migrations were left untouched. **Approval is requested** to either:
1. Re-baseline/squash `ai_assistant` migrations with `ObjectIdField` defined in the initial `CreateModel` operation, OR
2. Migrate the database adapter off Djongo 1.3.6.

---

## 5. Reproducible Environment & Regression Results (Tasks 5 & 6)

### Commands Executed & Actual Results
- `.\backend\venv\Scripts\python.exe backend\manage.py check`: **0 issues**
- `python -m unittest mcp_server/test_mcp_server.py mcp_server/test_mcp_http_security.py n8n/tests/test_workflows.py -v`: **15/15 passed**
- `.\backend\venv\Scripts\python.exe backend\payments\test_payment_security.py -v`: **4/4 passed**
- `cd web; npx tsc --noEmit`: **0 errors**

### Files Modified / Created
- `backend/.env.example` (created)
- `backend/core/settings.py` (modified: `USE_SQLITE_FOR_TESTS` option, payment settings)
- `backend/payments/views.py` (modified: payment security hardening)
- `backend/payments/test_payment_security.py` (created)
- `mcp_server/config.py` (modified: HTTP security config)
- `mcp_server/security.py` (created: ASGI security middleware)
- `mcp_server/server.py` (modified: `create_secured_http_app()` + `uvicorn` runner)
- `mcp_server/test_mcp_http_security.py` (created)
- `mcp_server/requirements.txt` (created)
- `PHASE_0_SECURITY_INFRASTRUCTURE_REPORT.md` (created)
- Git index: `git rm --cached backend.zip`

---

## 6. Phase 1 Readiness

- **Security & MCP HTTP:** Ready for Phase 1.
- **Database Migrations:** **BLOCKED** pending architectural decision on `ai_assistant` / Djongo 1.3.6 migrations.
- **Manual Action Required:** Rotate all credentials exposed in `backend.zip` (Git history).
