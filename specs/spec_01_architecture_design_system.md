# Spec 01: System Architecture, Data Model & Design System (`dperry.io` + `zeno.dperry.io`)

## 1. Project Overview
`dperry.io` is a personal engineering portfolio, travel/life journal, built-in Admin CMS, and AI-powered digital twin (**Zeno**) built on **Angular (v19+)**, **Firebase**, and **Google Cloud Platform (GCP)**.

### Core Pillars
1. **About & Projects (`dperry.io`):** Minimalist engineering portfolio showcasing featured work, architecture notes, and career background.
2. **Life & Travel Journal (`dperry.io/journal`):** Editorial reflections on travel, endurance, photography, and major life experiences.
3. **Zeno (Dual-Surface Conversational Generative UI):**
   - **Embedded Slide-Over Drawer (`dperry.io`):** Persistent `⌘K` drawer accessible from any page on the main site, with an **"Open in Zeno (`↗`)"** handoff button.
   - **Standalone Zeno-Only PWA (`zeno.dperry.io`):** Dedicated, installable Progressive Web App hosted via **Firebase Hosting Multisite** in the exact same Firebase project—sharing the same Angular widget library, Firestore, App Check, and Genkit backend.
4. **Private Admin CMS & Companion Mobile App:** Web `/admin` studio and a private **SwiftUI** iOS companion app (both locked to Dylan's single Firebase Auth UID) for publishing posts, uploading photos, and ingesting LinkedIn/persona docs.

---

## 2. Repository Structure (Monorepo + Angular Multi-Project Workspace)
```text
dperry-io/
├── specs/                        # Spec-Driven Development source of truth
│   ├── 01-architecture-and-design.md
│   ├── 02-angular-frontend-and-cms.md
│   ├── 03-zeno-generative-ui.md
│   ├── 04-firebase-genkit-backend.md
│   ├── 05-companion-mobile-cms.md
│   └── 06-security-billing-and-cicd.md
├── web/                          # Angular 19+ Multi-Project Workspace
│   └── projects/
│       ├── portal/               # Main site (dperry.io): Portfolio, Journal, /admin, Zeno Drawer
│       ├── zeno-pwa/             # Standalone Zeno-only PWA (zeno.dperry.io)
│       └── zeno-ui/              # Shared internal library: ZenoChatCore + 7 Angular Widgets
├── functions/                    # Firebase Functions v2 + Genkit (TypeScript)
├── mobile-cms/                   # Private SwiftUI iOS companion app (Xcode)
├── firebase.json                 # Multisite Hosting (portal + zeno), Firestore, Storage, Functions
├── firestore.rules               # Security rules (public read, owner-only write)
├── firestore.indexes.json        # Composite & 768-dim Vector indexes
└── storage.rules                 # Media upload rules (owner-only write)
```

---

## 3. Approved Visual Design System (Dark Forest Green & Warm Slate)
The UI leans minimalist, engineering-forward, with an editorial journal warmth. Both Dark and Light modes are first-class citizens via CSS custom properties toggled on `document.documentElement[data-theme]`.

### Color Tokens
| Token | Dark Mode (Default) | Light Mode | Usage |
| :--- | :--- | :--- | :--- |
| `--bg-base` | `#141816` | `#F2F3F0` | Primary page canvas & PWA background |
| `--bg-surface` | `#1B211E` | `#FFFFFF` | Cards, panels, Zeno drawer |
| `--bg-elevated` | `#232B27` | `#E8EBE6` | Hover states, code blocks, pills |
| `--border-subtle` | `#2B3530` | `#D7DDD8` | Hairline dividers and card borders |
| `--text-primary` | `#ECF1EE` | `#18201C` | Headings and primary copy |
| `--text-secondary` | `#9EABA3` | `#4E5B54` | Metadata, subtitles, captions |
| `--accent-primary` | `#1E4D3B` | `#1B4332` | Primary buttons, active nav, PWA theme color |
| `--accent-bright` | `#52B788` | `#2D6A4F` | Links, badges, map pins, chart bars, focus rings |
| `--accent-muted` | `rgba(82,183,136,0.14)` | `rgba(27,67,50,0.09)` | Subtle tag fills and highlight chips |

### Typography
- **UI & Headings:** `Inter` (or system sans fallback), tight tracking (`-0.02em`) on display headings.
- **Journal Editorial Body:** `Newsreader` or `Lora` serif for long-form travel/life reflections (`1.125rem`, line-height `1.75`).
- **Code, Metadata & Dates:** `JetBrains Mono` (`0.8125rem`).

---

## 4. Cloud Firestore Data Model

### `config/owner`
Stores the single authorized admin UID.
```json
{
  "uid": "<DYLAN_FIREBASE_AUTH_UID>",
  "displayName": "Dylan Perry",
  "email": "dylan@dperry.io"
}
```

### `projects/{projectId}`
```json
{
  "id": "proj-1",
  "slug": "personal-wisdom-rag",
  "title": "Personal Wisdom RAG",
  "summary": "Native SwiftUI app + Firebase Genkit agent indexing Kindle highlights.",
  "bodyMarkdown": "...",
  "techStack": ["SwiftUI", "Firebase Genkit", "Gemini 2.5", "Firestore Vector"],
  "repoUrl": "https://github.com/...",
  "liveUrl": "https://dperry.io",
  "coverImageUrl": "https://...",
  "featured": true,
  "status": "published",
  "year": 2026,
  "updatedAt": "Timestamp"
}
```

### `journal_posts/{postId}`
```json
{
  "id": "post-1",
  "slug": "patagonia-w-trek",
  "title": "Patagonia: Wind, Granite & Stillness",
  "subtitle": "Five days off-grid on the W Trek.",
  "category": "travel",
  "tags": ["hiking", "south-america", "reflection"],
  "bodyMarkdown": "...",
  "coverImageUrl": "https://...",
  "gallery": [
    { "url": "https://...", "caption": "Torres del Paine at sunrise", "location": "Chile" }
  ],
  "tripMeta": {
    "country": "Chile",
    "region": "Patagonia",
    "lat": -50.9423,
    "lng": -73.4068,
    "dates": "Nov 2025",
    "distanceMiles": 47
  },
  "status": "published",
  "publishedAt": "Timestamp",
  "updatedAt": "Timestamp"
}
```

### `knowledge_sources/{sourceId}`
Manual persona documents, FAQs, and uploaded LinkedIn profile PDF/JSON exports managed via `/admin`.
```json
{
  "id": "linkedin-2026",
  "type": "linkedin",
  "title": "LinkedIn Profile Export (2026)",
  "rawText": "...",
  "structuredData": {
    "roles": [],
    "skills": []
  },
  "updatedAt": "Timestamp"
}
```

### `knowledge_chunks/{chunkId}` (Vector Search Collection)
Automatically generated/updated by Firestore triggers whenever `projects`, `journal_posts`, or `knowledge_sources` change.
```json
{
  "sourceCollection": "journal_posts",
  "sourceId": "post-1",
  "sourceType": "trip",
  "title": "Patagonia: Wind, Granite & Stillness",
  "slug": "patagonia-w-trek",
  "chunkIndex": 0,
  "text": "...",
  "metadata": { "category": "travel", "lat": -50.9423, "lng": -73.4068 },
  "embedding": "FieldValue.vector([768 floats])",
  "updatedAt": "Timestamp"
}
```

### `zeno_sessions/{sessionId}` (Cross-Subdomain Handoff)
Short-lived (24-hour TTL) session snapshots used ONLY when a user clicks **"Open in Zeno (`↗`)"** from the `dperry.io` slide-over drawer to continue their exact conversation in `zeno.dperry.io/?s={sessionId}`.
```json
{
  "messages": [],
  "createdAt": "Timestamp",
  "expiresAt": "Timestamp"
}
```

### `zeno_rate_limits/{clientKey}`
Server-only collection (no client read/write) tracking per-IP / per-AppCheck-token request counts per hour and per day to protect Gemini quotas.