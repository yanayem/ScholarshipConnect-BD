# ScholarshipConnectBD — System Design and Architecture

ScholarshipConnectBD helps students discover scholarships, compare eligibility requirements and track applications. A Next.js website and an Expo mobile app share a Django REST API. The API connects user profiles, scholarship records, documents and application history.

[Architecture](#architecture) · [Data flow](#data-flow) · [Use cases](#use-cases) · [Student activity](#student-activity) · [Data model](#data-model) · [Classes](#classes) · [AI and automation](#ai-and-automation) · [Security](#security)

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

## Use cases

![UML use cases for students, mentors, administrators and external systems](./diagrams/use-cases.webp)

- **Students** search for awards, check eligibility, prepare documents, track applications and request mentorship.
- **Mentors** manage availability, respond to connection requests and coordinate sessions. The [community models](../backend/community/models.py) distinguish connections, sessions and reviews.
- **Administrators** moderate listings and discussions, review applications and send announcements. Publishing an award and updating a student's application are separate actions.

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

### Optional integrations

- **MCP.** The [server](../mcp_server/server.py) exposes six read tools, two resources and three prompts. Its [HTTP client](../mcp_server/client.py) reads the Django scholarship API. The default transport is stdio. Streamable HTTP requires explicit enablement and a configured token. See [MCP architecture](MCP_ARCHITECTURE.md).
- **n8n.** The [workflow definitions](../n8n/workflows/) cover feed collection, deadline filtering, a scholarship API health check and alert payload validation. They ship inactive. The health check does not exercise model inference, and payload validation alone does not deliver an alert. See [n8n setup](N8N_SETUP_GUIDE.md).

## Security

| Boundary | Implementation |
| --- | --- |
| Application identity | [Firebase authentication](../backend/accounts/authentication.py) verifies the bearer ID token. Django views apply permissions to the resulting user. |
| MCP HTTP | [MCP middleware](../mcp_server/security.py) checks a separate bearer token and applies rate limits. Missing or invalid credentials return HTTP 401. |
| Payment confirmation | The [SSLCommerz success handler](../backend/payments/views.py) checks gateway status, transaction ID, minimum amount and currency when configured. Outside mock mode, missing verification credentials return HTTP 503. |
| External services | Provider credentials belong in server configuration. The [backend environment template](../backend/.env.example) lists configuration keys. |

## Development workflow and references

The [Agile workflow diagram](./diagrams/01_sdlc_agile.png) illustrates the project's Scrum process. For a change to an application status or API contract, review the model, serializer, request handler and both clients together. Update the affected diagram and check the documented response against the implementation.

[User manual](../DOCUMENTATION.md) · [API routes](../backend/core/urls.py) · [Retrieval design](RAG_ARCHITECTURE.md) · [MCP security](MCP_SECURITY.md) · [Diagram files](./diagrams/)
