# ScholarshipConnectBD

> **Bridging the gap between Bangladeshi students and global opportunities.**
> A comprehensive mobile platform to discover, track, and apply for international scholarships.

---

## Project Overview
ScholarshipConnectBD is a specialized mobile application built with **React Native & Expo** and powered by a **Django REST Framework** backend. It serves as a central hub for students in Bangladesh to find prestigious scholarships like MEXT, Chevening, Fulbright, and DAAD.

---

## Project Design (Figma)
<p align="center">
  <img src="./mobile/assets/ScholarshipConnect-BD.png" alt="ScholarshipConnect-BD Project Figma Design" width="100%">
</p>

---

## Recent Achievements & Recognition

|  Champions of SDP 300 |                Prize Giving Ceremony                |
| :---: |:-----------------------------------------------------:|
| <img src="./mobile/assets/IMG_20260818_182021.jpg" width="100%"> | <img src="./mobile/assets/DSC03972.JPG" width="100%"> |
| **SDP 300 Champions — Summer 2026** |              **Award Ceremony at BUBT**               |

> **Team Scholarship Connect BD is proud to be awarded the Champions title in SDP 300 — Summer 2026, organized by the BASIS BUBT Chapter Club at Bangladesh University of Business and Technology (BUBT).**

This recognition is a reflection of our team’s dedication to innovation, creativity, and excellence in software development. As students of BUBT, we are grateful for the platform that nurtures talent and encourages impactful ideas.

Winning this title is not the end of our journey. It is a milestone that inspires us to continue learning, growing, and contributing to the tech ecosystem. We remain committed to building solutions that matter and to representing BUBT with pride in future endeavors.

<p align="center">
  <img src="./mobile/assets/DSC03647.JPG" alt="Team Scholarship Connect BD" width="100%">
  <br>
  <i>Team Scholarship Connect BD at the Award Ceremony</i>
</p>

---

## Core Features
- [x] **Smart Dashboard**: Real-time announcements and featured scholarships.
- [x] **Scholarship Discovery**: Advanced search and multi-layer filtering (Country, Level, Field).
- [x] **Eligibility Checker**: Instant matching based on CGPA and academic background.
- [x] **Deadline Calendar**: Visual tracking of upcoming application deadlines.
- [x] **Personalized Profiles**: Manage academic history, CGPA, and preferences.
- [x] **Firebase Authentication**: Secure login and registration with backend ID token verification.
- [x] **Web Support**: Full **Expo Web** compatibility for desktop and mobile browsers (Vercel-ready).
- [x] **Advanced Messaging Suite**: Instagram-style UI with Teal gradients, session timestamps, and LinkedIn-style professional reactions.
- [x] **Contextual Support**: Direct "Help" routing from scholarship application cards to Admin with auto-prefilled context.
- [x] **Media Sharing**: Secure image and document sharing within chats for faster application verification.
- [x] **Real-time Messaging**: Direct messaging system for Mentors & Students with Edit/Unsend/Reaction features.
- [x] **Material 3 Admin Console**: Professional Android-style dashboard for system management.
- [x] **Community Discussion**: Interactive forum with "Solved" status tracking and "Open Problems" filtering.
- [x] **Stories & Polls**: Share academic journeys through visual stories and participate in community polls.
- [x] **Mentorship Program**: Connect with verified mentors, book structured 1-on-1 sessions, and track progress through defined states.
- [x] **Student App Manager**: Oversee and approve scholarship submissions from the community.
- [x] **Global Broadcast**: Send instant notifications and alerts to all registered users.
- [x] **Moderation Center**: Protect community standards by managing reported content.
- [x] **Admin Analytics**: Visualize system performance with data-driven insights and KPIs.
- [x] **Activity History**: Audit trail for tracking all administrative actions.
- [x] **Document Vault**: Secure storage for certificates, SOPs, and LORs with image fallback.
- [x] **Direct Portal Access**: One-click redirection to official scholarship websites via secure in-app browsers.
- [x] **Hybrid Application Flow**: Seamless choice between self-tracking and professional agency assistance.
- [x] **Deadline Tracker**: Real-time progress tracking for application deadlines.
- [x] **Smart Reminders**: Push notification integration for upcoming deadlines.
- [x] **Scholarship Blog**: Curated articles, success stories, and application guides.

---
## System Architecture & Documentation
For a complete user manual, in-depth system architecture, Data Flow Diagrams (DFD), Entity-Relationship Diagrams (ERD), and our Agile (Scrum) SDLC Workflow, please refer to our core documentation:

- **[Complete User Manual & Documentation](./DOCUMENTATION.md)**
- **[System Design & Architecture](docs/SYSTEM_DESIGN.md)**

### API Documentation (Swagger)
The backend provides interactive API documentation powered by `drf-spectacular`.

- **Swagger UI**: [http://localhost:8000/swagger/api/](http://localhost:8000/swagger/api/) (Interactive testing)
- **Redoc**: [http://localhost:8000/api/redoc/](http://localhost:8000/api/redoc/) (Clean documentation)
- **OpenAPI Schema**: [http://localhost:8000/api/schema/](http://localhost:8000/api/schema/)

### Core Diagrams

[View the system diagrams in the documentation](DOCUMENTATION.md#system-diagrams)

| Figure | What to look for |
| --- | --- |
| [System Architecture](docs/diagrams/architecture.webp) | How the Next.js client connects to Django, MongoDB and external services |
| [Level 1 Data Flow Diagram](docs/diagrams/data-flow.webp) | How profile, scholarship and application data move between services |
| [UML Use Case Diagram](docs/diagrams/use-cases.webp) | Actions available to students, mentors and administrators |
| [UML Activity Diagram](docs/diagrams/student-activity.webp) | From sign-in and scholarship search to direct or agency applications |
| [Entity-Relationship Diagram (ERD)](docs/diagrams/entity-relationships.webp) | How users, applications and uploaded documents relate to scholarships |
| [UML Class Diagram](docs/diagrams/classes.webp) | Selected model attributes, methods and associations |

[Agile development workflow](docs/diagrams/01_sdlc_agile.png)

---
## Phase 2 - Professional Redesign (Latest Updates)
Recently, the platform underwent a significant UI/UX overhaul to meet global academic standards:


### Premium UX & Branding
- **Branded Splash Screen**: A professional logo entrance page with a 1.5s visibility delay, mimicking high-end apps like Facebook.
- **Branding Refinement**: Minimized UI clutter on authentication gates to emphasize brand identity and professional aesthetics.
- **Cross-Platform Support (Expo Web)**: Seamless accessibility via desktop and mobile browsers, optimized for **Vercel** hosting.
- **Vibrant Onboarding**: A redesigned 3-step intro flow (v4) using brand-specific colors (Teal, Lavender, Warning Orange) to educate new users.
- **Educational Layout**: Scholarship details redesigned with a focus on high-readability and professional hierarchy.
- **Immersive Header**: Branded teal background with glass-morphic controls.

### Professional Scholar Profiles
- **Academic Precision**: Dedicated fields for **Major / Course** and **Research Interests** for better AI matching.
- **Researcher Integration**: Direct integration with **Google Scholar** to showcase academic publications.
- **Smart Autocomplete**: Real-time suggestions for Degrees and Sub-fields based on global academic trends.
- **Profile Readiness**: Interactive progress bar indicating profile completion for AI Matchmaking.

### Professional Scholar & Support Communication
- **Messenger-like Experience**: Implemented a modern UI with **Teal Gradients**, dynamic bubbles, and session-grouped timestamps for a fluid chat experience.
- **LinkedIn-Style Reactions**: Users can now react to messages with professional emojis like **Like, Celebrate, Support, Insightful, and Curious**.
- **Contextual Help Routing**: Students can trigger support requests directly from their **Application Cards**. The system automatically pre-fills the chat with application details for the Admin.
- **Media & Image Sharing**: Integrated support for sharing images and screenshots directly within the conversation.
- **Modern Controls**: Support for **Message Editing**, **Unsending** (Delete for Everyone), and **Enter-to-Send** keyboard optimization.
- **Read Receipts**: Real-time visual feedback with single/double-check (Done-all) status icons.
- **Direct Admin Access**: A dedicated "Support" button in the main Inbox for immediate staff assistance.

### Android-Native Admin Console (Full Management Suite)
- **Material 3 Dashboard**: Centralized metrics for scholarships, users, applications, and mentorship sessions.
- **Secondary Security Gate**: Protected by an additional Django-admin login layer for enhanced security.
- **Bulk Upload Tool**: Specialized endpoint for admins to upload 100+ scholarships via a single JSON payload.
- **Moderation Center**: A dedicated system to review reported posts and comments to ensure a safe community.
- **Mentor Approval System**: Evaluate and approve expert mentors to guide younger students.
- **Advanced Analytics**: Interactive charts and progress bars showing user trends, top scholarship countries, and engagement rates.
- **Activity Logs**: A transparent audit trail tracking every admin action for accountability.

### ScholarPoints and Pro AI
See [business rules](#business--monetization-model) for redemption and review criteria.

### Scholar Network (LinkedIn Style)
- **Dual-Tab Feed**: Redesigned community hub with "Feed" (Discussions) and "Network" (Mentors).
- **AI Bio Assistant**: Instant profile bio generation using LLM models (Groq/Gemini).
- **Smart Autocomplete**: Real-time suggestions for Countries and Fields based on global database trends.

---

## Business & Monetization Model
ScholarshipConnectBD operates on a **Hybrid-Contribution Model** designed to foster community growth while providing premium academic value.

### 1. Scholarship reviews and points

Submit at `/scholarships/add`. Staff review pending entries at `/admin/scholarships`.
The review endpoint `POST /api/scholarships/{id}/approve/` accepts one decision per submission.

| Action | Points | Review rule |
| --- | ---: | --- |
| `approve` | +200 | Verify the official link and confirm a distinct opportunity. |
| `reject` | 0 | Duplicate, expired, incomplete or unverifiable listing. |
| `invalid` | −300 | Confirm incorrect or fabricated information and supply a reason in `note`. Balances can become negative. |

The submission form checks `POST /api/scholarships/duplicates/` after typing pauses. Staff can open **Compare duplicates** on a pending submission to inspect up to five matches, including other pending entries. Students see published entries only.

The first four-digit year in the title takes precedence over the deadline year. Different known years are treated as separate cycles. Verify the funding cycle manually, especially for extensions and rolling deadlines. If either year is missing, the system still compares the two entries. Matching official URLs or identical normalized title/provider pairs block duplicate submissions and approvals. Similar language or meaning triggers review only.

For multilingual semantic search install `backend/requirements-rag.txt` and set `RAG_MODEL_DIR` to the local multilingual E5 directory containing `model_quantized.onnx` and `tokenizer.json`. Without the model, URL, title, provider, wording and limited Bangla aliases still work. No similarity score triggers a penalty.

### 2. Pro AI and paid passes

At `/upgrade-pro`, redeem 1,000 points for seven days of Pro AI. Redemption spends points only on confirmation. Additional redemptions extend the expiry. The profile exposes `ai_reward_until` and `ai_quota`. Reward access leaves paid membership unchanged. Calendar limits carry over on upgrade.

| Allowance | Free | Pro AI |
| --- | ---: | ---: |
| Chat, bios and post edits combined per day | 10 | 100 |
| SOP generation, review and paraphrasing combined per month | 2 | 20 |
| CV reviews per month | 2 | 15 |
| Eligibility checks per month | 3 | 50 |

The 90-day Pro pass is priced at BDT 599. Existing Lifetime members retain unlimited AI requests. Web and mobile checkout simulate activation only with backend DEBUG and ALLOW_MOCK_PAYMENTS enabled. New simulated payments are excluded from completed revenue. Live settlement has not been verified.

### 3. Mentorship Marketplace
- **Verified Expertise**: Mentors are vetted by admins and can build a professional reputation within the platform.
- **1-on-1 Guidance**: A structured system for booking and managing personalized scholarship strategy sessions.
- **Session Lifecycle**: Management of session states including `Pending`, `Approved`, `Rejected`, and `Completed`.
- **Technical Note**: Booking requests are processed using the Mentor's **User ID** (linked to their profile) to ensure database integrity.

### 4. AI-Powered Assistance
- **Hybrid AI Matchmaker**: Powered by a **Hybrid Content-Based Recommendation Engine** using **TF-IDF Vectorization** and **Cosine Similarity** to match student bios with scholarship requirements.
- **AI Suite**: Specialized tools for **SOP Writing**, **CV Review**, and **Eligibility Checking**.
- **Usage Tracking**: Detailed logging of AI requests (`AI_REQUEST_LOG`) to enforce rate limits based on user tier.

---

## Technology Stack

### Frontend (Mobile & Web)
- **Mobile App**: React Native & Expo (SDK 56).
- **Web Portal (Next.js)**: Full-featured modern web application built with **Next.js 16 (App Router)**, **React 19**, and **Tailwind CSS v4** (`/web`).
- **Web Hosting**: Optimized for Vercel and standard Node.js environments.
- **Navigation**: Expo Router (Mobile) & Next.js App Router (Web).
- **Authentication**: **Firebase Authentication** (Firebase Web JS SDK & Mobile React Native Firebase).
- **Styling**: Native StyleSheet with a **Dual-Layer Theme Engine** on mobile; Tailwind CSS & Lucide Icons on Next.js web.
- **Animations**: **React Native Reanimated** for mobile fluid transitions.
- **UI Components**:
  - `expo-web-browser`: Secure and integrated web browsing within the mobile app.
  - `react-native-calendars`: For scholarship deadline tracking on mobile.
  - `@expo/vector-icons` & `lucide-react`: Iconography across mobile and web.
  - `expo-image-picker`: Reliable document capture and profile photo uploads.
- **Persistence**: **AsyncStorage** (Mobile) and **localStorage / cookies** (Web).

### Backend (API & AI)
- **Framework**: **Django 3.2** (Robust & Scalable Python Framework).
- **Architecture**: **RESTful API** powered by Django REST Framework (DRF) with OpenAPI/Swagger (`drf-spectacular`).
- **Database**: **MongoDB Atlas** (NoSQL Cloud Database for flexible data schemas).
- **Database Connector**: **Djongo** (Seamlessly maps Django ORM to MongoDB).
- **Deployment & Runtime**: Production on Render pinned to **Python 3.11** runtime (`runtime.txt`) with custom Django 3.2 context compatibility patches.
- **Auth Verification**: Custom middleware verifying **Firebase ID Tokens** (`FirebaseAuthentication`).
- **AI Multi-Provider Engine**: Resilient LLM fallback chain supporting **xAI (Grok)**, **Groq**, **Google Gemini**, and **Pollinations AI** with automatic API key rotation and model failover.

---

## Database Architecture
ScholarshipConnectBD utilizes a **hybrid relational-document approach** by leveraging **MongoDB Atlas** via the **Djongo** connector. For a full technical overview, see the [Entity-Relationship Diagram (ERD)](erdigram.md).

### User & Profile Schema (Relational)
The core user data follows a structured relational pattern:
- **User Model**: Standard Django Auth user (Username, Email, Password).
- **Profile Model**: A `OneToOne` extension of the User model containing academic records, personal details, and preferences.

### Scholarship Schema (Document-based)
Scholarship entries are stored as flexible JSON-like documents:
- **Basic Info**: Title, Provider, Country, Amount, and Category.
- **Academic Criteria**: Minimum CGPA, Study Level, and Field requirements.
- **Tracking Data**: Application deadlines, status (Active/Pending/Rejected), and user bookmarks.

---

## Media & Storage Architecture
ScholarshipConnectBD utilizes a hybrid storage setup supporting both local development and cloud production media:

- **Local Storage**: Served via Django static media handler (`backend/media/` at `/media/`).
- **Cloudinary Integration**: Dynamic cloud storage via `django-cloudinary-storage` (`MediaCloudinaryStorage` and `RawMediaCloudinaryStorage`).

### Media Directory & Upload Sub-folders
- 📂 **`documents/`**: Application certificates, resumes, SOPs, and user uploaded documents.
- 👤 **`profile_pics/`**: Compressed user profile avatars (`profile_pics/user_<id>_avatar.<ext>`).
- 🎓 **`scholarships/`**: Featured scholarship banners and opportunity images.

---

## UI & Design Theme
The application follows a **Premium, Minimal, and Modern** design system focused on clarity and scholar focus.

### Color Palette
- **Primary**: Sophisticated Warm Teal (`#2A9D8F`) - Main branding and CTAs.
- **Background**: Warm Cream (`#F8F2E7`) - A soft, academic backdrop for high readability.
- **Secondary**: Light Lavender (`#F2ECFF`) - Subtle section highlighting.
- **Surface**: Pure White (`#FFFFFF`) - For cards, modals, and input fields.

### Typography & Spacing
- **Font Family**: `Inter` (Regular, Medium, SemiBold, Bold) for maximum readability.
- **Base Spacing**: 16px (md) grid system.
- **Border Radius**: Professional **24px-36px** for cards and buttons.

---

## Project Structure

```text
ScholarshipConnectBD/
├── mobile/                       # Frontend (React Native + Expo Router)
│   ├── app/                      # Application Screens (File-based Routing)
│   │   ├── (auth)/               # Authentication Flow (Login, Register, Forgot)
│   │   ├── (tabs)/               # Main App Navigation (Dashboard, Search, Saved, Profile)
│   │   ├── admin/                # Android-Style Admin Console (Material 3)
│   │   │   ├── index.js          # Admin Home (System Summary & Analytics)
│   │   │   ├── moderation.js     # Community Standards & Report Management
│   │   │   └── ...               # Analytics, Logs, Broadcast, Users
│   │   ├── ai-tools/             # ScholarConnect AI Suite (SOP, CV, Eligibility)
│   │   ├── community/            # Discussion Forum & "Open Problems" Feed
│   │   ├── mentorship/           # Mentor Discovery & Session Booking
│   │   ├── messages/             # Real-time Chat (Edit/Unsend support)
│   │   ├── profile/              # Scholar Profiles & Academic Records
│   │   ├── scholarships/         # Dynamic Scholarship Detail Views
│   │   ├── blog/                 # Success Stories & Application Guides
│   │   ├── upgrade-pro.js        # Premium Subscription & Monetization Hub
│   │   ├── leaderboard.js        # Gamified Contribution Rankings
│   │   └── _layout.js            # Root Navigation & Theme Provider
│   ├── components/               # Reusable UI Components
│   │   ├── cards/                # Scholarship, Mentor, and Post cards
│   │   ├── AutocompleteInput.js  # Smart academic field suggestions
│   │   └── ...                   # Custom Buttons, Inputs, Loaders
│   ├── services/                 # Infrastructure Layer
│   │   ├── api.js                # Centralized Axios instance with Interceptors
│   │   └── firebase.js           # Firebase Client SDK Configuration
│   ├── constants/                # App Config, Brand Colors, and Shared Strings
│   ├── theme.js                  # Centralized Dual-Layer Theme Engine
│   └── package.json              # Project Dependencies & Scripts
├── web/                          # Web Portal (Next.js 16 + React 19 + Tailwind CSS)
│   ├── src/app/                  # App Router Pages & Layouts
│   │   ├── admin/                # Web Admin Dashboard & Management
│   │   ├── ai-tools/             # Web AI Matchmaker, SOP, CV Review
│   │   ├── community/            # Web Discussion & Forum
│   │   ├── mentorship/           # Web Mentorship Discovery & Booking
│   │   ├── messages/             # Web Real-time Chat
│   │   ├── profile/              # Web Profile Management & Edit
│   │   ├── scholarships/         # Web Scholarship Discovery & Details
│   │   ├── upgrade-pro/          # Web Pro Subscription & Payments
│   │   └── ...                   # Auth, Settings, Blog, Calendar
│   ├── src/components/           # Reusable Web UI Components
│   ├── src/context/              # Auth & Global Context Providers
│   ├── src/lib/                  # API Client & Firebase Web SDK
│   └── package.json              # Web Dependencies & Scripts
├── backend/                      # Backend (Django REST Framework)
│   ├── core/                     # Project Settings & Firebase Auth Middleware
│   ├── accounts/                 # User Profiles, ScholarPoints & Mentorship logic
│   ├── scholarships/             # Scholarship Database & Verification Logic
│   ├── community/                # Discussions, Polls, Stories & Chat API
│   ├── applications/             # Application Tracking & Document Vault
│   ├── ai_assistant/             # LLM Integration (xAI Grok/Groq/Gemini) & Usage Logs
│   ├── payments/                 # SSLCommerz Integration for Pro Tier
│   ├── blog/                     # Success Stories & Educational Content
│   ├── notifications/            # Push Notifications & System Broadcasts
│   ├── media/                    # Secure Storage for User Documents & Media
│   │   ├── documents/            # Application certificates, resumes & SOP documents
│   │   ├── profile_pics/         # User profile picture uploads
│   │   └── scholarships/         # Scholarship banners and opportunity images
│   ├── manage.py                 # Django Management CLI
│   └── .env                      # Secure Credentials (DB URI, Firebase Keys)
├── docs/                         # System design, MCP, RAG and n8n documentation
│   ├── audit/                    # Audit findings
│   ├── diagrams/                 # System models and workflow diagrams
│   └── SYSTEM_DESIGN.md          # System analysis and data flows
├── DOCUMENTATION.md              # Complete User Manual & Technical Guide
├── SMART_MATCHMAKER.md           # Smart Matchmaker Architecture, Scoring Breakdown & Flowchart
├── AI_MATCHMAKER.md              # AI Algorithm & NLP Technical Deep-dive
├── erdigram.md                   # Entity-Relationship Diagram (Database)
├── AGENTS.md                     # Developer Guide & Migration Notes
├── LAYOUT_DOCUMENTATION.md       # UI Components & Theme Documentation
└── README.md                     # Project Overview & Entry Point
```

---

## Getting Started

### 1. Unified Development Command
For the best experience, run both the backend and mobile frontend together:
```bash
cd mobile
npm run dev
```
*Note: Ensure your Android Emulator is running or a physical device is connected via USB/WiFi.*

### 2. Frontend (Mobile) Setup
```bash
cd mobile
npm install
npx expo start
```

### 3. Frontend (Web Portal - Next.js) Setup
```bash
cd web
npm install
npm run dev
```
*Web portal will be accessible at: [http://localhost:3000](http://localhost:3000)*

### 4. Backend Setup
```bash
cd backend
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
# Configure .env with MONGODB_URI, FIREBASE_SERVICE_ACCOUNT_KEY, and FIREBASE_ADMIN_UIDS (see docs/STAFF_ACCESS.md)
python manage.py migrate
python manage.py runserver
```

### 5. Deployment (Mobile Standalone)
To build a standalone APK for production:
```bash
cd mobile
# 1. Update app.json (name, slug, android.package)
# 2. Run prebuild
npx expo prebuild --clean
# 3. Build with EAS
eas build -p android --profile preview
```

---

## Security & Verification

### Scholarship Verification System
To maintain the quality and authenticity of data, the platform implements a dual-layer verification flow:
1. **User Submission**: Any registered user can contribute by submitting a scholarship. These are initially marked as **`Pending`**.
2. **Admin Review**: Staff members review pending submissions in the **Admin Home**.
3. **Activation**: Only after admin approval does a scholarship become **`Live`** and visible to the community.

### Firebase Authentication
The app uses **Firebase SDK** for robust cross-platform authentication:
- **Real-time Sync**: Automatic profile creation in the Django backend upon Firebase signup.
- **ID Token Verification**: The backend verifies Firebase-issued JWT tokens for every API request, ensuring top-tier security.

---

## Meet the Team

| Student ID | Name | Designation | GitHub |
| :--- | :--- | :--- | :--- |
| 20245103-160 | **Yeasin Arafat Nayem** | Team Leader / Frontend Dev | [yanayem](https://github.com/yanayem) |
| 20245103-133 | **S.M. Azman Sikder Durjay** | Co-Leader / Backend Dev | [azmansikder](https://github.com/azmansikder) |
| 20245103-139 | **Mostar-Shid Billah** | Frontend Developer | [mostarshid](https://github.com/mostarshid) |
| 20245103-151 | **Shudipto Ghosh** | Backend Developer | [shudiptoghosh](https://github.com/shudiptoghosh) |
| 20245103-143 | **Dipta Dey** | QA Engineer / DB Admin | [Dipto-04](https://github.com/Dipto-04) |

### Project Contributors

| Name | Role | Contributions | GitHub |
| :--- | :--- | :--- | :--- |
| **Arefa Rahman** | Frontend Contributor | [IELTS input validation](https://github.com/yanayem/ScholarshipConnect-BD/commit/19977fa89d6f638090c6cee03c23c47022e21c52) and [browser caching for discussions and mentor profiles](https://github.com/yanayem/ScholarshipConnect-BD/commit/59048ce2e72b3ac04c0fb884769773d09a74458e) | [ArefaRahmanApy](https://github.com/ArefaRahmanApy) |
| **Iftekhar Ifti** | Backend Contributor | [Eligibility API inputs](https://github.com/yanayem/ScholarshipConnect-BD/commit/4d73ae39d1c6fb12ade81b8026c9ce795fcfa86b) and [scholarship eligibility checks for IELTS, academic level and field of study](https://github.com/yanayem/ScholarshipConnect-BD/commit/9cfc529172a63eed3257d4ee26a7de2e762cfbc8) | [iftekharifti02](https://github.com/iftekharifti02) |

### Supervised By:
**Jahid Tanvir**  
Lecturer, Dept. of CSE  
Bangladesh University of Business and Technology (BUBT)

---
*Created for Bangladeshi Scholars.*
