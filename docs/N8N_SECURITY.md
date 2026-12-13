# n8n Security & Data Quality

- Bound to `127.0.0.1:5678` (not publicly exposed).
- Requires `N8N_ENCRYPTION_KEY` via `.env` (never committed).
- All 4 workflows default to `"active": false`.
- Webhook workflow (`04_personalized_alerts.json`) requires `headerAuth` and defaults to `dry_run: true`.
- No hardcoded API keys or student PII in workflow JSONs.
