# dperry.io & Zeno

Personal engineering portfolio, editorial travel & life journal, built-in Admin CMS, and AI-powered digital twin (**Zeno**) built with **Angular 19+**, **Firebase**, **Firebase Genkit**, and **Vertex AI**.

- **Main Site (`dperry.io`):** Portfolio, Journal, private `/admin` CMS studio, and a persistent `⌘K` Zeno slide-over drawer.
- **Standalone Zeno PWA (`zeno.dperry.io`):** Installable full-screen Progressive Web App hosted via Firebase Hosting Multisite with seamless cross-subdomain conversation handoff (`?s={sessionId}`).
- **Generative UI (`zeno-ui`):** Instead of plain text replies, Zeno returns strictly typed JSON responses that render 7 interactive Angular widgets directly inside chat bubbles (`project_card`, `trip_card`, `trip_map`, `photo_carousel`, `career_timeline`, `skills_chart`, and `comparison_table`).

---

## Architecture

```mermaid
flowchart LR
  subgraph Hosting["Firebase Hosting (Multisite)"]
    Portal["dperry.io<br/>Angular Portal + /admin CMS"]
    PWA["zeno.dperry.io<br/>Standalone Zeno PWA"]
  end

  SharedLib["web/projects/zeno-ui<br/>Shared Chat Core + 7 Widgets"]
  Portal --> SharedLib
  PWA --> SharedLib

  subgraph Backend["Firebase Functions v2 (Node 22 + Genkit)"]
    AskZeno["askZeno (onCall)<br/>App Check + Rate Limits"]
    Triggers["onProjectWrite<br/>onJournalPostWrite<br/>onKnowledgeSourceWrite"]
    LinkedIn["ingestLinkedInProfile<br/>(Owner-only onCall)"]
    KillSwitch["billingKillSwitch<br/>(Pub/Sub: billing-alerts)"]
  end

  subgraph Data["Firebase & Google Cloud"]
    Firestore["Cloud Firestore<br/>Content + 768-dim Vector Search"]
    Storage["Cloud Storage<br/>media/** (Images & PDFs)"]
    Vertex["Vertex AI<br/>gemini-2.5-flash<br/>text-embedding-004"]
    Budget["GCP Billing Budget<br/>Pub/Sub Alerts"]
  end

  Portal --> Firestore
  Portal --> Storage
  Portal --> AskZeno
  Portal --> LinkedIn
  PWA --> AskZeno
  PWA --> Firestore

  AskZeno --> Firestore
  AskZeno --> Vertex
  Triggers --> Firestore
  Triggers --> Vertex
  LinkedIn --> Vertex
  LinkedIn --> Firestore
  Budget --> KillSwitch
  KillSwitch --> Firestore
```

### Key Architectural Choices
- **Automatic RAG Indexing:** Publishing or editing a document in `projects`, `journal_posts`, or `knowledge_sources` automatically triggers a Cloud Function that chunks (~500 tokens, 80-token overlap), embeds via Vertex AI `text-embedding-004` (768 dimensions), and upserts vectors into `knowledge_chunks`. Unpublishing or deleting clears stale chunks automatically.
- **Native Firestore Vector Search:** `askZeno` runs `findNearest` (`COSINE` distance, top 8 chunks) alongside `knowledge_sources/persona` and the last 6 conversation turns, then generates a Zod-validated `ZenoResponse` with `gemini-2.5-flash`.
- **Single-Owner Security Model:** All CMS writes (Web `/admin`, Cloud Storage `media/**`, and `ingestLinkedInProfile`) verify that the caller's Firebase Auth UID matches the server-provisioned `config/owner` document.
- **4-Layer Public AI Cost Protection:**
  1. **Firebase App Check (reCAPTCHA Enterprise)** enforced on `askZeno`.
  2. **Transactional Firestore Rate Limits:** 15 req/hr and 40 req/day per visitor (hashed IP + App Check appId), plus a 500 req/day site-wide circuit breaker.
  3. **Cloud Run Concurrency Cap:** `maxInstances: 5`, `timeoutSeconds: 30`, `memory: "512MiB"`.
  4. **Automated Billing Kill-Switch:** `billingKillSwitch` subscribes to GCP Budget alerts on `billing-alerts` and flips `config/zeno_limits.enabled = false` when monthly spend reaches budget, pausing Zeno gracefully without affecting static hosting.

---

## Repository Structure

```text
.
├── specs/                        # Spec-Driven Development architecture & design docs
├── web/                          # Angular 19+ multi-project workspace
│   └── projects/
│       ├── zeno-ui/              # Shared library: ZenoChatCore, ZenoWidgetHost, 7 widgets, theme tokens
│       ├── portal/               # Main site (dperry.io): Portfolio, Journal, /admin CMS, Zeno drawer
│       └── zeno-pwa/             # Standalone PWA (zeno.dperry.io): manifest, icons, service worker
├── functions/                    # Firebase Functions v2 + Genkit + Vertex AI (TypeScript / Node 22)
│   └── src/
│       ├── config/               # Firebase Admin & Genkit Vertex AI setup
│       ├── schemas/              # Shared Zod contracts for ZenoResponse & widgets
│       ├── triggers/             # onProjectWrite, onJournalPostWrite, onKnowledgeSourceWrite
│       ├── functions/            # askZeno, ingestLinkedInProfile, billingKillSwitch
│       └── utils/                # Token chunker, vector indexer, rate limiter, owner auth
├── .github/workflows/            # PR build checks (ci.yml) & main branch deploy (deploy.yml)
├── firebase.json                 # Multisite hosting (portal + zeno), Firestore, Storage, Functions
├── .firebaserc                   # Firebase project & hosting target mappings
├── firestore.rules               # Single-owner CMS + published-only public reads + 24h session handoff
├── firestore.indexes.json        # Composite query indexes + 768-dim vector index
└── storage.rules                 # Public media read, owner-only 10MB image/PDF write
```

---

## Prerequisites

- **Node.js 22+** and **npm**
- **Firebase CLI** (`npm install -g firebase-tools`)
- **Google Cloud CLI (`gcloud`)** (for one-time IAM / Vertex AI API setup)
- A **Firebase project on the Blaze plan** with Authentication, Cloud Firestore, Cloud Storage, Cloud Functions, Vertex AI, and (optionally) App Check enabled

---

## Local Setup

### 1. Clone and install dependencies

```bash
git clone <YOUR_REPO_URL>
cd dperry.io

npm --prefix functions install
npm --prefix web install
```

### 2. Configure Firebase Web App credentials

Add your Firebase Web App config (`apiKey`, `appId`, `messagingSenderId`, and optional `recaptchaEnterpriseSiteKey`) to:

- `web/projects/portal/src/environments/environment.ts` & `environment.prod.ts`
- `web/projects/zeno-pwa/src/environments/environment.ts` & `environment.prod.ts`

### 3. Provision the single owner document in Firestore

Create `config/owner` in the Firebase Console (client writes are intentionally denied by `firestore.rules`):

```json
{
  "uid": "<YOUR_FIREBASE_AUTH_UID>",
  "displayName": "Dylan Perry",
  "email": "dylan@dperry.io"
}
```

Optionally enable a **Firestore TTL policy** on `zeno_sessions.expiresAt` so cross-subdomain handoff snapshots auto-expire after 24 hours.

---

## Running Locally

### Build the shared UI library first
Whenever you start local dev (or modify `web/projects/zeno-ui`), build `zeno-ui`:

```bash
npm --prefix web run build:zeno-ui
```

### Start the Angular apps
Run either app in its own terminal:

```bash
# Main portal (http://localhost:4200)
npm --prefix web run start:portal

# Standalone Zeno PWA (http://localhost:4201)
npm --prefix web run start:zeno
```

### Build & emulate the backend
```bash
# Compile TypeScript functions
npm --prefix functions run build

# Start local Firebase Emulators (Auth, Functions, Firestore, Hosting, Storage, Pub/Sub, UI)
firebase emulators:start
```

---

## Building & Deploying

### Production build (all packages)

```bash
npm --prefix functions run build
npm --prefix web run build
```

This outputs:
- `functions/lib/` — compiled Node 22 Cloud Functions
- `web/dist/portal/browser/` — Hosting target `portal` (`dperry.io`)
- `web/dist/zeno-pwa/browser/` — Hosting target `zeno` (`zeno.dperry.io`, including `ngsw-worker.js`, `manifest.webmanifest`, and icons)

### One-time GCP IAM & Vertex AI setup

Before your first Functions v2 deploy, ensure Vertex AI is enabled and the default compute service account has Vertex AI + Eventarc permissions (replace `<PROJECT_ID>` and `<PROJECT_NUMBER>`):

```bash
gcloud services enable aiplatform.googleapis.com --project=<PROJECT_ID>

gcloud projects add-iam-policy-binding <PROJECT_ID> \
  --member=serviceAccount:<PROJECT_NUMBER>-compute@developer.gserviceaccount.com \
  --role=roles/aiplatform.user
```

### Manual deploy via Firebase CLI

```bash
firebase login
firebase deploy --only hosting,functions,firestore,storage
```

To deploy only specific targets:

```bash
firebase deploy --only hosting:portal
firebase deploy --only hosting:zeno
firebase deploy --only functions
firebase deploy --only firestore:rules,firestore:indexes,storage
```

### GitHub Actions CI/CD

- **Pull Requests (`.github/workflows/ci.yml`):** Verifies both the Angular multi-project workspace (`zeno-ui`, `portal`, `zeno-pwa`) and TypeScript Cloud Functions compile cleanly.
- **Push to `main` (`.github/workflows/deploy.yml`):** Authenticates via the `GCP_SA_KEY` repository secret, builds `web/` and `functions/`, and deploys to Firebase.

---

## Design System

Both `dperry.io` and `zeno.dperry.io` share a **Dark Forest Green & Warm Slate** design system defined in `web/projects/zeno-ui/src/lib/styles/design-tokens.css` with first-class Dark (default) and Light mode toggling:

| Token | Dark Mode | Light Mode | Role |
| :--- | :--- | :--- | :--- |
| `--bg-base` | `#141816` | `#F2F3F0` | Primary canvas & PWA background |
| `--bg-surface` | `#1B211E` | `#FFFFFF` | Cards, panels, Zeno drawer |
| `--accent-primary` | `#1E4D3B` | `#1B4332` | Primary actions & PWA theme color |
| `--accent-bright` | `#52B788` | `#2D6A4F` | Links, badges, map pins, chart bars |
| Typography | `Inter` / `Newsreader` / `JetBrains Mono` | — | UI / Editorial Journal / Code & Metadata |
