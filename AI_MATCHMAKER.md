# ScholarConnect AI — Matchmaker Algorithm Specification

## Scoring Distribution (100 Points)

| Component | Maximum Points | Notes |
|---|---:|---|
| IELTS | 20 | 0.0–9.0 band scale in 0.5 increments |
| Country | 25 | Exact token & canonical alias matching |
| Field / Major / Skills | 25 | Major, department, research interests, skills |
| Academic Level | 15 | Bachelors, Masters, PhD, Diploma |
| TF-IDF + Cosine Similarity | 15 | Classical NLP (`TfidfVectorizer` + `cosine_similarity`) |
| **Total** | **100** | No artificial floor; clamped to `[0.0, 100.0]` |

## IELTS Scoring & Edge Cases
- **Meets or exceeds requirement:** `20` pts
- **0.5 band below:** `10` pts
- **1.0 band below:** `5` pts
- **>1.0 band below:** `0` pts
- **Missing student IELTS when required:** `0` pts (`verification_pending`)
- **IELTS explicitly not required:** Remaining `80` points normalized to `100`
- **Unknown requirement:** Never assumes `6.5`; marks `verification_pending`

## Eligibility Separation
Match Score (relevance) is separated from Mandatory Eligibility (`eligible`, `ineligible`, `verification_pending`), with `failed_requirements` and `missing_requirements` returned explicitly.
