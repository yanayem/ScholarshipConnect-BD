# n8n Workflow Inventory

| # | File | Trigger | Nodes | Purpose |
|---|---|---|---|---|
| 1 | `01_scholarship_feed_collector.json` | Schedule (6h) | 3 | Collects & normalizes live scholarships from Scholars4Dev (`status: pending_review`) |
| 2 | `02_deadline_monitor.json` | Schedule (Daily 09:00) | 3 | Filters active scholarships with deadlines within 14 days |
| 3 | `03_ai_service_health_monitor.json` | Schedule (15m) | 2 | Monitors backend `/api/scholarships/` availability |
| 4 | `04_personalized_alerts.json` | Authenticated Webhook | 2 | Validates approved scholarship payload with `dry_run` support |
