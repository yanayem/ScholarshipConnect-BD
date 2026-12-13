# ScholarConnect AI — Forensic Audit & Bug Register

## Summary
- **Baseline Tests:** `ai_assistant.test_matchmaker` — 8/8 passing (`OK`)
- **Database Engine:** Djongo (MongoDB connector for Django)
- **Key Confirmed Bugs Fixed:**
  1. **BUG-001 (P1 — Matchmaker 105-Point Cap):** Replaced 105-point CGPA-weighted scoring with 100-point IELTS-based scoring in `backend/ai_assistant/matchmaker.py` and `backend/ai_assistant/views.py`.
  2. **BUG-002 (P1 — Country Substring False Match):** Replaced substring matching (`'us' in 'australia'`) with exact token/alias set matching in `backend/ai_assistant/matchmaker.py`.
  3. **BUG-003 (P1 — Expired Deadlines in Matchmaker):** Filtered out expired scholarships (`deadline < timezone.localdate()`) in `calculate_hybrid_scholarship_matches()`.
  4. **BUG-004 (P1 — Scholarship Filters Broken on Mobile):** Fixed Country, Level, Field, and Search filtering in `mobile/app/(tabs)/scholarships/index.js`.
  5. **BUG-005 (P2 — Admin Users Pagination):** Disabled DRF `PAGE_SIZE=20` pagination on `UserListView` in `backend/accounts/views.py` so admin sees all users.
  6. **BUG-006 (P3 — Mentorship UI Overlap/Alignment):** Fixed `StatusBar.currentHeight` `NaN` header overlap and card footer wrapping across `mobile/app/mentorship/`.

## Potential Risks (Documented for Production)
- `ALLOWED_HOSTS = ['*']` and `CORS_ALLOW_ALL_ORIGINS = True` in `backend/core/settings.py` should be restricted to production domains before commercial launch.
- `UserListView` uses `IsAuthenticated` rather than `IsAdminUser`; restrict if non-admin clients do not require user directory access.
