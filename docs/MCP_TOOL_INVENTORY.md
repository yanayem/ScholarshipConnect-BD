# MCP Tool Inventory

| # | Tool | Mode | Key Inputs |
|---|---|---|---|
| 1 | `search_scholarships` | Read-only | `query`, `destination_country`, `academic_level`, `field_of_study`, `funding_type`, `limit` |
| 2 | `get_scholarship_details` | Read-only | `scholarship_id` |
| 3 | `check_eligibility` | Read-only | `scholarship_id`, `cgpa`, `cgpa_scale`, `ielts_score`, `academic_level`, `field_of_study`, `nationality` |
| 4 | `match_scholarships` | Read-only | `academic_level`, `field_of_study`, `preferred_countries`, `skills`, `ielts_score`, `cgpa`, `limit` |
| 5 | `get_upcoming_deadlines` | Read-only | `days_ahead`, `destination_country`, `academic_level`, `limit` |
| 6 | `get_funding_details` | Read-only | `scholarship_id` |

- **Resources (2):** `scholarconnect://info/platform`, `scholarconnect://info/ielts-policy`
- **Prompts (3):** `scholarship_discovery_prompt`, `eligibility_assessment_prompt`, `personalized_matching_prompt`
