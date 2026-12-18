# Data quality and release gates

## What was measured

Two manually authored reference awards in English and Bengali cover title, provider, country, level, funding, deadline, IELTS, application URL and description. The Bengali reference includes a null score with an explicit exemption. The benchmark checks normalized fields and that exemption separately. The two examples do not estimate general performance.

| Method | Valid / input | Exact comparisons | Mean completeness | Invalid | Repeated observations detected |
|---|---:|---:|---:|---:|---:|
| BeautifulSoup | 2/2 | 18/18 | 47.2% | 0 | 2/2 |
| Scrapy | 2/2 | 18/18 | 47.2% | 0 | 2/2 |
| Playwright | 2/2 | 18/18 | 47.2% | 0 | 2/2 |
| LLM | Unmeasured | Unmeasured | Unmeasured | Unmeasured | Unmeasured |

Completeness counts non-null values across 18 content keys, including scale. It can penalize legitimate exemptions. Exact comparisons include the expected null. Both synthetic records carried warnings because application endpoints were intentionally unprobed. The public Chevening observation contained a closed-application heading and insufficient publication details. It stayed in review. No public accuracy score was calculated.

## Control decisions

1. Check terms manually, prefer verified official sources, then dry run. Unknown columns, malformed dates and invalid scales require correction. Inspect partial failures by item. The dashboard counts warning-bearing records separately from individual warning codes.
2. Compare normalized fields and source, reference and requirement states for exact observation identity. Repeated records update method, hash history and last_seen. Content changes can create new review candidates. Existing scholarship records are never overwritten by this pipeline.
3. Candidate rules combine title similarity with shared links (70), provider and country (87), deadline (95), or identical hash (92). These are heuristic thresholds out of 100. The first qualifying match is shown. Check program, discipline, year, institution and conflicting eligibility manually. Candidate precision and recall on public data remain unknown.
4. Inspect source evidence for every record. Missing or elapsed deadlines, missing or broken application links, closed calls and unknown CGPA scales block publication. External links and uncertain probes require manual checking. HEAD can fail even on a usable site. Low model confidence below 0.8, model-derived funding and unresolved eligibility require review. Evidence matching cannot prove semantic correctness.
5. Reject duplicates or confirm distinctness and source verification. Publication claims the observation and reserves a normalized program identity before ORM insertion. The benchmark persisted three unique observations, eight runs and one synthetic scholarship. Repeat approval failed. No production database was used.

## Operational limits

A crash between reservation and final linkage can leave publishing records. Inspect acq_publications, the observation and Scholarship before recovery. Never blindly retry an uncertain write. Rejected observations remain deduplicated until a meaningful change. The pipeline has no automatic merge or edit-in-place of approved awards. Metrics, source hashes and history need retention policies. Scans of existing records and synchronous collection are suitable for small batches. Load, concurrent workers, host-wide throttling, OCR, arbitrary layouts, adversarial model behavior and production authentication require further testing.
