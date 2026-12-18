# ScholarshipConnectBD — System Design and Architecture

ScholarshipConnectBD helps students discover scholarships, compare eligibility requirements and track applications. A Next.js website and an Expo mobile app share a Django REST API. The API connects user profiles, scholarship records, documents and application history.

[Architecture](#architecture) · [Data flow](#data-flow) · [Use cases](#use-cases) · [Student activity](#student-activity) · [Data model](#data-model) · [Classes](#classes) · [AI and automation](#ai-and-automation) · [Exports](#exports) · [Webhooks](#webhooks) · [Security](#security) · [Operations and verification](#operations-and-verification) · [Development workflow](#development-workflow-and-references)

## Architecture

![Web architecture showing Next.js, Django REST Framework, MongoDB and external services](./diagrams/architecture.webp)

The diagram follows the web client. The mobile app calls the same backend. The web application also has server routes for university and professor searches.

| Component | Responsibility | Source |
| --- | --- | --- |
| Web and mobile clients | Collect user input, send authenticated requests and display results | [Next.js API client](../web/src/lib/api.ts) · [Expo API client](../mobile/services/api.js) |
| Identity | Verify Firebase ID tokens and map each Firebase UID to a Django user | [Authentication](../backend/accounts/authentication.py) |
| Application API | Route requests to accounts, scholarships, applications, community, payments, notifications and AI services | [Django routes](../backend/core/urls.py) |
| Persistence | Map Django models to MongoDB through Djongo | [Database settings](../backend/core/settings.py) |
| Document storage | Keep ownership and file references in the application database and store vault files through Cloudinary | [UserDocument](../backend/applications/models.py) |
| Academic search | Query university and researcher directories through Next.js routes | [Universities](../web/src/app/api/universities/route.ts) · [Professors](../web/src/app/api/professors/route.ts) |

### Request lifecycle

1. The client signs in through Firebase and includes the ID token in the Authorization header of protected requests.
2. The [authentication class](../backend/accounts/authentication.py) verifies the token using the Firebase Admin SDK. It uses the UID as the Django username when looking up or creating the local account. The profile holds application-specific information such as academic qualifications.
3. The view checks permissions and selects the records relevant to the operation. For example, the saved-scholarship list filters by the requesting user, while the administrative data-quality report requires staff access.
4. A serializer converts model data into response fields. Downloads use a separate file renderer. Views that call external providers also depend on their credentials and availability.

The standard database configuration uses Djongo. Setting `USE_SQLITE_FOR_TESTS=True` selects an in-memory SQLite database for isolated tests. MongoDB migrations and storage behavior require separate verification.

## Data flow

![Level 1 data flow between users, application processes, data stores and external services](./diagrams/data-flow.webp)

The nine processes in the diagram group related requests. A student can use several processes in one session.

| Process | Input | Result |
| --- | --- | --- |
| 1. Identity and profile | Firebase ID token and academic details | Django user and profile data |
| 2. Scholarship management | Listings, search filters and staff review | Published opportunities and moderation decisions |
| 3. Matching and eligibility | Student qualifications and scholarship criteria | Ranked suggestions or an assessment for one award |
| 4. Writing assistance | Profile, target scholarship or supplied text | Draft, review or rewritten passage |
| 5. Applications and documents | Scholarship ID, applicant details and vault documents | Application record and linked documents |
| 6. Community and mentorship | Discussions, connection requests and bookings | Posts, mentor connections and sessions |
| 7. Deadlines and notifications | Award dates and notification events | Calendar entries and user notices |
| 8. Subscriptions and payments | Checkout request and gateway result | Payment record and membership update when confirmed |
| 9. Academic exploration | University or researcher search criteria | Directory results from external services |

### Scholarship intake and review

A listing describes an award. An application records one student's progress toward that award. The two records have separate owners, permissions and review outcomes.

| Entry point | Processing | Result |
| --- | --- | --- |
| `POST /api/scholarships/` | The [view set](../backend/scholarships/views.py) records the submitter and checks staff status. | Staff submissions start as active. Other submissions start as pending. |
| `POST /api/scholarships/extract-url/` | The server fetches HTML, removes non-content elements with BeautifulSoup and sends up to 8,000 characters to the model. | Returns a structured preview with the supplied URL as the official link. This action does not save the listing. |
| `POST /api/scholarships/ai-extract/` | The server parses model output from supplied text and attempts to convert the deadline to a date. | Creates a listing. Invalid dates become empty, so reviewers should check the deadline and original source. |
| `POST /api/scholarships/{id}/approve/` | Staff submit an `action` of `approve` or `reject`. | Approval sets `active`. Rejection sets `rejected`. This action refuses to reject an already active listing. |

When the previous state was pending and a submitter exists, the review handler attempts to add **200 ScholarPoints** for approval or deduct **50** for rejection. The [notification helper](../backend/notifications/utils.py) creates an in-app record, attempts Firebase Cloud Messaging delivery and optionally sends email. A stored notice alone cannot confirm that a device received the push.

The separate [discovery command](../backend/scholarships/management/commands/auto_find_scholarships.py) searches for candidate URLs and parses pages in batches. Running that command requires BeautifulSoup and a configured model provider. The command itself does not establish a recurring schedule.

## Use cases

![UML use cases for students, mentors, administrators and external systems](./diagrams/use-cases.webp)

- **Students** search for awards, check eligibility, prepare documents, track applications and request mentorship.
- **Mentors** manage availability, respond to connection requests and coordinate sessions. The [community models](../backend/community/models.py) distinguish connections, sessions and reviews.
- **Administrators** moderate listings and discussions, review applications and send announcements. Publishing an award and updating a student's application are separate actions.

### Mentorship and communication

A student may connect with a mentor and separately request a consultation. The two operations use different status values in the [community models](../backend/community/models.py).

| Record | Relationship | Stored state |
| --- | --- | --- |
| `MentorConnection` | Sender and receiver, unique per ordered pair | `pending`, `accepted` or `rejected` |
| `MentorshipSession` | Mentor, mentee, topic and message, with optional date and time | `pending`, `approved`, `rejected` or `completed` |
| `ChatMessage` | Sender and receiver, with text or image content | Read flag and optional reaction |

An accepted connection does not imply that a session has been approved. A client should read the booking record before showing a confirmed appointment.

## Student activity

![Student activity from sign-in and search through direct or agency application](./diagrams/student-activity.webp)

A student can search manually or start with profile-based recommendations. After reviewing an award, the student can follow the provider's official link or request agency assistance. Opening an external website does not establish that the provider received an application.

### Application sequence

The following sequence follows a new application through the [application routes](../backend/applications/urls.py) and [request handlers](../backend/applications/views.py).

```mermaid
sequenceDiagram
    actor Student
    participant Client as Web or mobile
    participant API as Django REST API
    participant Auth as Firebase Admin SDK
    participant DB as MongoDB via Djongo
    Student->>Client: Submit application
    Client->>API: POST /api/applications/apply/ with ID token
    API->>Auth: Verify ID token
    Auth-->>API: Verified identity
    API->>DB: Look up user and scholarship application
    alt New application
        API->>DB: Save application and link owned documents
        API-->>Client: 201 Created
    else Existing application eligible for update
        API->>DB: Update existing application
        API-->>Client: 200 OK
    end
    Student->>Client: Open application tracker
    Client->>API: GET /api/applications/
    API-->>Client: Application records and current statuses
```

> **Document selection matters.** On creation, a nonempty `documents` list links only matching files owned by the applicant. An empty or omitted list links **all documents in that applicant's vault**. Clients should make this behavior clear before submission.

### Document and application operations

| User action | API operation | Effect |
| --- | --- | --- |
| Save an opportunity | `POST /api/applications/saved/` | Creates a bookmark independently of an application. |
| Upload a file | `POST /api/applications/documents/` | Creates a vault record that can be referenced by document ID. |
| Apply | `POST /api/applications/apply/` | Associates a scholarship with the applicant, application type and supporting documents. |
| Remove an attachment | `DELETE /api/applications/apply/{id}/documents/{doc_id}/` | Removes the association with this application. The file remains in the vault. |
| Update progress | `PATCH /api/applications/apply/{id}/` | The staff handler records the supplied status and attempts to notify the applicant. |

For example, a student can attach one transcript to two applications. Removing its link from the first application leaves the second association intact. Deleting the vault record is a separate operation at `/api/applications/documents/{id}/`.

## Data model

![Entity relationships among users, scholarships, applications, documents and supporting records](./diagrams/entity-relationships.webp)

The ER diagram represents Django model relationships. The database adapter determines how MongoDB stores them.

| Relationship | Rule |
| --- | --- |
| User and profile | A profile holds academic details, preferences and membership information for a user. |
| User and scholarship | A user can bookmark many awards. Each user–scholarship pair has at most one saved bookmark. |
| User and application | The application model declares a unique user–scholarship pair. A repeat request can update an existing record. |
| Application and document | The many-to-many relationship lets an applicant reuse a document across applications. |
| User and mentorship | A connection represents the relationship between participants. A session represents an individual booking. |

**Status vocabulary**

- [Scholarship](../backend/scholarships/models.py) publication states are `pending`, `active` and `rejected`.
- [ScholarshipApplication](../backend/applications/models.py) supports `Saved`, `Applied`, `Processing`, `Under Review`, `Accepted` and `Rejected`. The default is `Applied`. Application types are `Self` and `Agency`.
- A `SavedScholarship` bookmark is a separate record from an application with status `Saved`.

## Classes

![UML class diagram showing domain model attributes, methods and associations](./diagrams/classes.webp)

| Domain | Implementation |
| --- | --- |
| Accounts | [Profile](../backend/accounts/models.py) stores academic and membership data and provides `upgrade_to_pro()`. |
| Scholarships | [Scholarship](../backend/scholarships/models.py) stores criteria and deadlines. The [view set](../backend/scholarships/views.py) handles filtering and moderation. |
| Applications | [Application models](../backend/applications/models.py) define bookmarks, application records and documents. [Serializers](../backend/applications/serializers.py) translate records into API payloads. |
| Payments and notices | [Payment records](../backend/payments/models.py) track transactions. [Notifications](../backend/notifications/models.py) hold user-facing messages. |

## AI and automation

### Ranking, eligibility and chat

| Endpoint | How it works |
| --- | --- |
| `GET /api/ai/matchmaker/` | The [matcher](../backend/ai_assistant/matchmaker.py) combines profile rules with optional TF-IDF similarity. A high score cannot guarantee eligibility. |
| `POST /api/ai/check-eligibility/` | The [eligibility service](../backend/ai_assistant/services.py) compares a selected award with profile values or supplied overrides for IELTS, academic level and major. |
| `POST /api/ai/live-support/` | The [chat handler](../backend/ai_assistant/views.py) retrieves up to five relevant records, adds context to the question and returns citation metadata with the answer. |

[Retrieval](../backend/ai_assistant/rag.py) expands Bengali and Banglish search terms, filters expired records and ranks whole scholarship records using TF-IDF or token overlap. If no record matches, the handler passes the original question to the model. In that case, students should verify award-specific claims against the official listing.

The [AI service](../backend/ai_assistant/services.py) tries Groq, Gemini and OpenRouter in order. The architecture diagram shows Gemini as one example. Provider availability depends on configuration.

### How to interpret a match score

The [scoring function](../backend/ai_assistant/matchmaker.py) calculates a ranking score and a separate eligibility decision. The score measures profile fit. It is not a probability of receiving funding.

| Component | Maximum points | How the matcher uses it |
| --- | ---: | --- |
| Country | 25 | Compares preferences and country aliases, including worldwide awards. |
| Field and skills | 25 | Looks for preferred subjects or skills in the listing. |
| IELTS | 20 | Awards 20 for meeting a required band, 10 for a half-band shortfall and 5 for a one-band shortfall. |
| Academic level | 15 | Compares degree levels and aliases. |
| Text similarity | 15 | Multiplies the bounded TF-IDF cosine similarity by 15. The contribution is zero if similarity is unavailable. |

**Worked example.** A student earns 25 for country, 25 for field, 15 for level and 12 for similarity. With IELTS 6.0 against a required 6.5, the student earns another 10 and scores **87/100**. The mandatory IELTS check still returns `ineligible`. If the award explicitly states that IELTS is not required (`not_required`), the remaining 77 points are scaled from 80 to 100 and rounded to **96.2** by Python's round-to-even rule.

The matcher checks minimum CGPA separately. A failed mandatory check takes precedence over missing information. Missing required scores or an unknown English requirement produce `verification_pending` when no check has failed. An `eligible` result covers the rules evaluated by the matcher. Applicants still need to review the provider's full criteria.

### Writing tools and usage limits

The [AI routes](../backend/ai_assistant/urls.py) separate SOP drafting, review, paraphrasing and CV review. The [usage helper](../backend/ai_assistant/views.py) permits five operations per day for free accounts on views that call it. It resets the counter when the date changes and increments it before generation. A failed generation may therefore consume an operation. Accounts with current Pro access bypass this check.

[Profile.is_currently_pro](../backend/accounts/models.py) checks the membership flag and expiry. A timed upgrade can extend an active subscription. A lifetime upgrade has no expiry date.

### Optional integrations

- **MCP.** The [server](../mcp_server/server.py) exposes seven read tools, two resources and three prompts. Its [HTTP client](../mcp_server/client.py) reads the Django scholarship API. The default transport is stdio. Streamable HTTP requires explicit enablement and a configured token. See [MCP architecture](MCP_ARCHITECTURE.md).
- **n8n.** The [workflow definitions](../n8n/workflows/) cover feed collection, deadline filtering, a scholarship API health check and alert payload validation. They ship inactive. The health check does not exercise model inference, and payload validation alone does not deliver an alert. See [n8n setup](N8N_SETUP_GUIDE.md).

## Exports

The [export views](../backend/scholarships/export_views.py) provide two GET endpoints. Both accept `export_format=json`, `csv`, `xlsx` or `pdf`. Unsupported formats return HTTP 400.

| Endpoint | Access and default | Selection |
| --- | --- | --- |
| `/api/scholarships/export/` | Authenticated user, CSV | Up to 500 records in descending ID order, with optional case-insensitive country and level filters. |
| `/api/scholarships/export/data-quality/` | Staff, JSON | Examines up to 500 records and returns those missing a deadline or official link. |

For example, `GET /api/scholarships/export/?country=Germany&level=Masters&export_format=xlsx` requests a workbook. The standard columns are ID, title, provider, country, level, deadline and amount.

- JSON includes `title`, `count` and `results`. CSV and XLSX use spreadsheet cell sanitization.
- The [renderer](../backend/scholarships/exports.py) uses openpyxl for workbooks and ReportLab for a compact PDF. The PDF shows only the first five columns and truncates long values. Use a structured format when the deadline and amount matter.
- The standard export starts from all scholarship records without an active-only filter. Its results can include pending or rejected listings. Confirm publication status before sharing an export publicly.

## Webhooks

The [webhook API](../backend/webhooks/urls.py) separates administrator-managed delivery from inbound notifications.

**Outbound delivery**

1. Staff register an endpoint and supported event names at `/api/webhooks/endpoints/`. A dry run records the operation without sending a request.
2. The [delivery service](../backend/webhooks/services.py) checks for an existing idempotency key, records a delivery, validates the destination and signs the event payload. The default loop makes up to three attempts with backoff. To deduplicate repeated dispatches, callers must reuse a stable key.
3. Staff can inspect `/api/webhooks/deliveries/` and request a manual retry with `POST /api/webhooks/deliveries/{id}/retry/`. A manual retry uses a derived key.

**Inbound verification**

`POST /api/webhooks/inbound/` checks `X-Webhook-Timestamp` and `X-Webhook-Signature` against the raw request body using [HMAC-SHA256](../backend/webhooks/security.py). The default timestamp tolerance is five minutes. The [receiver](../backend/webhooks/views.py) returns HTTP 401 on verification failure and HTTP 200 with an acceptance response on success.

The receiver currently acknowledges valid requests without applying business changes. Timestamp validation alone cannot deduplicate an event repeated within the allowed window. The repository defines an outbound dispatcher, but no scholarship approval call to that dispatcher was found. Automatic delivery to n8n remains an integration step.

## Security

| Boundary | Implementation |
| --- | --- |
| Application identity | [Firebase authentication](../backend/accounts/authentication.py) verifies the bearer ID token. Django views apply permissions to the resulting user. |
| MCP HTTP | [MCP middleware](../mcp_server/security.py) checks a separate bearer token and applies rate limits. Missing or invalid credentials return HTTP 401. |
| Payment confirmation | The [SSLCommerz success handler](../backend/payments/views.py) checks gateway status, transaction ID, minimum amount and currency when configured. Outside mock mode, missing verification credentials return HTTP 503. |
| External services | Provider credentials belong in server configuration. The [backend environment template](../backend/.env.example) lists configuration keys. |

## Operations and verification

| Signal | What it measures | Interpretation |
| --- | --- | --- |
| [GET /api/health/](../backend/core/urls.py) | Attempts to obtain a database cursor and returns 503 on a handled operational error. | This is a narrow database check. It does not exercise file storage, model providers or payments. |
| [GET /api/ai/metrics/](../backend/ai_assistant/monitoring.py) | Staff can inspect counts, failures, cache hits, average duration, estimated cost and the latest 20 entries. | Each process retains up to 500 entries in memory. Restarts clear the data. Models without a configured price contribute a zero estimate. |

The metrics recorder is called by [tests](../backend/tests_phase1.py). The provider functions currently do not call it. An empty dashboard cannot establish that no AI requests occurred, and the estimates are unsuitable for billing.

### Reproduce the focused checks

From the repository root, configure a disposable backend environment using the [environment template](../backend/.env.example). Install the backend dependencies and ensure `openpyxl` and `reportlab` are available for the export views. Then run the following in a POSIX shell.

```sh
cd backend
USE_SQLITE_FOR_TESTS=True python manage.py test tests_phase1 ai_assistant.test_rag ai_assistant.test_matchmaker payments.test_payment_security
```

These suites cover export helpers, webhook checks, metrics access, retrieval, scoring and payment safeguards. The local receiver test posts a sample request directly. A full delivery test would also trigger a business event and verify the resulting signed payload and delivery record.

## Development workflow and references

![Agile development cycle from backlog through sprint review](./diagrams/01_sdlc_agile.png)

The Scrum workflow below uses an eligibility rule change as a running example.

| Stage | Example deliverable |
| --- | --- |
| Product backlog | A student needs to distinguish an unknown IELTS requirement from an explicit exemption. |
| Sprint planning | Define acceptance criteria for required, missing and exempt scores. |
| Sprint backlog | Split work across parsing, scoring, API fields, client presentation and regression tests. |
| Implementation | Update the rule and expose the reason for the eligibility result. |
| Quality assurance | Check boundary scores and compare API responses with the displayed recommendation. |
| Release candidate | Verify compatibility with existing profiles and records that lack IELTS values. |
| Review and retrospective | Review ambiguous listings with stakeholders and add unresolved cases to the backlog. |

For a change to an application status or API contract, review the model, serializer, request handler and both clients together. Update the affected diagram and check the documented response against the implementation.

[User manual](../DOCUMENTATION.md) · [API routes](../backend/core/urls.py) · [Retrieval design](RAG_ARCHITECTURE.md) · [MCP security](MCP_SECURITY.md) · [Diagram files](./diagrams/)

## Registered acquisition and evidence search

The [staff console](../FEATURE_ACCESS_GUIDE.md) calls /api/acquisition/ for registered sources, previews, staging, review and operational metrics. [Collectors](../backend/acquisition/collect.py) and the [Scrapy spider](../backend/acquisition/spider.py) feed the same [validation and publication pipeline](../backend/acquisition/pipeline.py). Scheduled collection requires a signed n8n request. Approval inserts a new Scholarship and links its provenance in the same MongoDB database. The legacy discovery and AI import actions remain separate.

[Evidence retrieval](../backend/acquisition/retrieval.py) ranks contextual passages alongside record matches and returns excerpts for the support bot, scholarship search and matchmakers. Optional [E5 and embedded Qdrant](RAG_LOCAL.md) add dense passage retrieval and reciprocal rank fusion. The admin graph follows shared fields on active scholarships. [Verification boundaries](../FEATURE_VERIFICATION_MATRIX.md) distinguish these paths from embedding search and graph databases.
