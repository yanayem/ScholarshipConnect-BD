# Acquisition schema and storage

The contract lives in [schema.py](backend/acquisition/schema.py). Pydantic rejects extra source and award keys. Collection records stay in the configured Django MongoDB database. The existing Scholarship table and serializer keep their previous shapes.

## Source

Register with POST /api/acquisition/ as staff after verifying terms. The following shape illustrates a detail source on a reserved example domain. Replace it with an approved, resolvable HTTPS URL.

```json
{"action":"register","source":{"name":"Provider awards","url":"https://awards.example/detail","method":"beautifulsoup","selectors":{"title":"h1","deadline":"time","application_url":"a.apply"},"terms_approved":true,"verified":false,"scheduled":false,"enabled":true}}
```

The ID hashes method and canonical URL. Methods are beautifulsoup, scrapy, playwright, document and llm. Optional listing and next_page select anchors. load_more selects a browser button. preferred selects groq, gemini or openrouter. Pages range from 1 to 8, item limit 1 to 50, delay 0.5 to 60 seconds, timeout 2 to 30 seconds. The network guard also caps requests at 100 per Fetch instance.

## Award

| Keys | Meaning and validation |
|---|---|
| title, description, provider, country, level, field | Title required, 2–255 characters. Others nullable strings. Provider represents university or funding organization. Multiple disciplines are retained as text. |
| funding, tuition, living, travel | Nullable category and coverage text. No inferred benefits or currency conversion. |
| cgpa, scale, ielts | Nullable numbers. CGPA 0–100 bounded by supplied positive scale. IELTS 0–9 in half steps. Source scale retained. |
| alternative_language, nationality | Nullable alternative language evidence and restrictions. |
| opens, deadline | Nullable ISO dates. Ambiguous numeric dates and reversed intervals rejected. Past deadlines yield expired quality. |
| application_url, source_url | Nullable official application destination and required provenance URL. HTTPS, no user credentials. Tracking parameters and fragments removed. |
| method, extracted_at, verified_at | Collection method and UTC acquisition time. Last human verification starts null. |
| content_hash, reference, evidence | SHA-256 of acquired bytes or rendered HTML, optional page, sheet, row or record locator, and field-to-text map. Deterministic fields may reflect decoded values or resolved links. LLM quotes must contain the literal value and occur in the submitted text. |
| requirements, confidence, completeness, warnings, quality | Requirement states, nullable model score from 0 to 1, populated-field fraction, warning codes and review, expired or verified classification. |

IELTS, CGPA, alternative language and nationality start as not_specified when absent or unverified when present. Explicit recognized IELTS or CGPA exemptions become not_applicable. Staff verification confirms present requirements. Unknown scores stay null. NFC, whitespace, Bengali digits and month names, aliases for countries, levels, disciplines and funding, and limited university prefix cleanup are applied. Alias coverage is finite.

## Files and persistence

Use the award keys through application_url as headers in CSV or first-row XLSX, or as keys in JSON objects and XML scholarship elements. Example UTF-8 CSV for a disposable review test follows.

```csv
title,country,level,deadline,ielts
নদী গবেষণা বৃত্তি,বাংলাদেশ,মাস্টার্স,২০৩২-০৫-০১,প্রয়োজন নেই
```

Markdown uses labelled lines and --- separators. HTML uses article blocks and headings. Text PDFs use labelled pages. The subprocess limits time and, on Linux, CPU and memory. Maximum upload is 3,000,000 bytes. PDF policy excludes encrypted documents and more than 40 pages. XLSX checks archive expansion, external links, macros and formulas. Use UTF-8 when possible. Encoding detection can fail. There is no OCR. schema.row emits flat JSON-compatible values with nested fields serialized for future Arrow integration. No Parquet writer is claimed.

- acq_sources stores registrations. acq_runs holds counts, timestamps, safe errors and event failures. Dry runs omit persisted ingestion records and return up to ten previews.
- acq_records retains the canonical record, state, candidate differences, reviewer data and repeated hash observations. acq_publications reserves a program identity. Published observations point to scholarship_id. Original eligibility evidence stays available after projection. The legacy model receives a four-point CGPA projection and the funding category in amount.
- acq_receipts holds expiring signed-request digests. acq_metrics stores provider-call metadata. The existing webhooks app stores endpoints and deliveries. Keep secrets server-side and restrict database access.
