# Spec 02: Angular Multi-Project Frontend, Zeno PWA & Built-In Admin CMS

## 1. Framework & Workspace Structure
- **Angular 19+** with **Standalone Components** (no NgModules), **Signals** (`signal`, `computed`, `effect`), and new control flow (`@if`, `@for`, `@switch`).
- **Styling:** Tailwind CSS v4 (or SCSS) wired strictly to the CSS custom properties defined in `specs/01-architecture-and-design.md`.
- **Firebase SDK:** `@angular/fire` (`provideFirebaseApp`, `provideFirestore`, `provideAuth`, `provideStorage`, `provideFunctions`, `provideAppCheck`).
- **Workspace Targets (`web/angular.json`):**
  1. `projects/zeno-ui` — Shared internal Angular library containing `ZenoChatCoreComponent`, `ZenoWidgetHostComponent`, and all 7 interactive Generative UI widgets.
  2. `projects/portal` — Main website deployed to **`dperry.io`** (Portfolio, Journal, `/admin` CMS, and persistent Zeno slide-over drawer).
  3. `projects/zeno-pwa` — Standalone **Zeno-only PWA** deployed to **`zeno.dperry.io`** (zero portfolio nav clutter, full-screen chat, installable app).

---

## 2. Main Site (`projects/portal` → `dperry.io`)
### Routes (`app.routes.ts`)
- `/` -> `HomeAboutComponent` (Hero, Bio, Featured Projects grid, Latest Journal preview)
- `/projects` -> `ProjectsListComponent`
- `/projects/:slug` -> `ProjectDetailComponent`
- `/journal` -> `JournalListComponent` (Filterable by `All`, `Travel`, `Life`, `Engineering`)
- `/journal/:slug` -> `JournalDetailComponent` (Editorial serif layout, photo gallery lightbox, map badge)
- `/admin` -> `AdminShellComponent` (Guarded by `ownerAuthGuard`)

### Shell & Persistent Zeno Drawer
- **Top Navbar:** Sticky glassmorphic bar with `dperry.io` wordmark, nav links (`About`, `Projects`, `Journal`), Theme Toggle button (persisted to `localStorage`), and prominent **Ask Zeno (`⌘K`)** button.
- **Global Keyboard Shortcut:** Pressing `Cmd+K` (macOS) or `Ctrl+K` (Windows/Linux) toggles the persistent Zeno slide-over drawer from any route.
- **Zeno Drawer (`ZenoDrawerComponent`):**
  - Mounted at the root `AppComponent` level so chat history persists seamlessly as visitors navigate between `/projects` and `/journal`.
  - Wraps `<lib-zeno-chat-core mode="drawer" />` from `projects/zeno-ui`.
  - Header includes an **"Open in new tab (`↗`)"** button that saves the active thread to `zeno_sessions/{sessionId}` and opens `https://zeno.dperry.io/?s={sessionId}` in a new browser tab.

---

## 3. Standalone Zeno-Only PWA (`projects/zeno-pwa` → `zeno.dperry.io`)
- Configured via `ng add @angular/pwa --project zeno-pwa` with `@angular/service-worker` and `ngsw-config.json`.
- **`manifest.webmanifest`:**
  - `"name": "Zeno — Dylan Perry's AI"`
  - `"short_name": "Zeno"`
  - `"start_url": "/"`
  - `"display": "standalone"`
  - `"background_color": "#141816"`
  - `"theme_color": "#1E4D3B"`
  - Custom Forest Green `Z` icon set (`192x192`, `512x512`, `maskable`).
- **Full-Screen Layout:**
  - Minimal top bar: Zeno emblem, Dark/Light theme toggle, **"Install App"** button (wired to `beforeinstallprompt` on Chrome/Edge/Android, plus an iOS Safari *"Share → Add to Home Screen"* modal hint), **"New Chat"** button, and a subtle `dperry.io ↗` link.
  - Mounts `<lib-zeno-chat-core mode="fullscreen" />` centered up to `max-w-3xl` so wide widgets (Trip Map, Photo Carousel, Comparison Table) have generous breathing room.
  - **Session Handoff:** On load, checks for `?s={sessionId}` query param, hydrates the conversation from `zeno_sessions/{sessionId}`, and cleans the URL.
  - **External Navigation:** Clicking a Project Card or Trip Card inside `zeno.dperry.io` opens `https://dperry.io/projects/:slug` or `https://dperry.io/journal/:slug` in a new tab (`target="_blank"`).

---

## 4. Built-In Admin CMS (`dperry.io/admin`)
Protected by `ownerAuthGuard` verifying `auth.currentUser.uid === config/owner.uid`.

### Tabs & Capabilities
1. **Journal & Projects Editor:**
   - Create/edit drafts and published items.
   - Split-pane Markdown editor with live editorial preview.
   - Drag-and-drop image uploader to Firebase Cloud Storage (`media/{collection}/{id}/...`) with caption editing.
   - Optional **Trip Metadata** drawer (Country, Region, Lat/Lng picker, Dates) for Travel posts so they automatically appear on Zeno's Interactive Trip Map widget.
   - **Publish / Save** writes to Firestore, automatically triggering the backend embedding pipeline.
2. **Zeno Knowledge Base & LinkedIn Manager:**
   - **Persona & FAQ Editor:** Edit `knowledge_sources/persona` (Dylan's voice, tone, bio facts, opinions, boundaries).
   - **LinkedIn Uploader:** Upload a LinkedIn "Save to PDF" export (or JSON/text paste) calling `ingestLinkedInProfile` Cloud Function.
   - **Index Health Panel:** Displays total indexed chunks, last indexed timestamp, and a manual "Re-index All" button.