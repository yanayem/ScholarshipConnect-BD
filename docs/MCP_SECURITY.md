# MCP Security & Privacy

- **Read-Only Surface:** No database writes, payments, admin actions, or private student profile exposure.
- **Input Validation:** Typed schemas + `validate_ielts_band()` (`0.0–9.0`, `0.5` steps), `cgpa` bounds, and `limit` clamped to `MAX_RESULT_LIMIT=25`.
- **Transport:** Local `stdio` by default; `streamable-http` disabled unless `MCP_REMOTE_ENABLED=true` and `MCP_REMOTE_AUTH_TOKEN` is configured.
