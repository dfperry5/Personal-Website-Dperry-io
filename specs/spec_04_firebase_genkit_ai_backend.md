# Spec 04: Firebase Functions v2 + Genkit AI Backend

## 1. Runtime & Stack
- **Node.js 22 (TypeScript)** on **Firebase Functions v2** (Cloud Run under the hood).
- **AI Orchestration:** **Firebase Genkit** (`genkit`, `@genkit-ai/vertexai`, `@genkit-ai/firebase`).
- **Models (via Vertex AI for unified GCP billing):**
  - Chat / Structured Output: `vertexAI.model('gemini-2.5-flash')`
  - Embeddings: `vertexAI.embedder('text-embedding-004')` (768 dimensions)
- **Vector Store:** **Cloud Firestore Native Vector Search** (`findNearest` with `COSINE` distance on `knowledge_chunks.embedding`).

## 2. Automatic Ingestion & Indexing Pipeline
Whenever Dylan publishes or edits content (from `/admin` or the iOS companion app), Firestore triggers automatically keep Zeno's brain up to date:

1. **`onProjectWrite`** (`onDocumentWritten('projects/{projectId}')`):
   - If `status !== 'published'` or document deleted -> delete all `knowledge_chunks` where `sourceId == projectId`.
   - Otherwise, chunk `title + summary + techStack + bodyMarkdown` (~500 tokens per chunk, 80 token overlap), embed each chunk via `text-embedding-004`, and batch-upsert into `knowledge_chunks`.
2. **`onJournalPostWrite`** (`onDocumentWritten('journal_posts/{postId}')`):
   - Same publish-gate and chunk/embed workflow, preserving `tripMeta` (lat, lng, country, dates) and `coverImageUrl` in chunk metadata so Zeno can populate Trip Cards and Trip Maps accurately.
3. **`onKnowledgeSourceWrite`** (`onDocumentWritten('knowledge_sources/{sourceId}')`):
   - Chunks and embeds persona/FAQ docs and parsed LinkedIn data.
4. **`ingestLinkedInProfile`** (`onCall`, owner-only):
   - Accepts a base64 PDF (LinkedIn "Save to PDF") or raw text uploaded from `/admin`.
   - Extracts text, uses Gemini to structure `roles[]` and `skills[]` JSON alongside raw text, and saves to `knowledge_sources/linkedin` (which triggers `onKnowledgeSourceWrite`).

## 3. Zeno Conversational Flow (`askZeno`)
Exposed via `onCallGenkit` (or `onCall` wrapping the Genkit flow) with:
- **`enforceAppCheck: true`** (rejects requests without a valid Firebase App Check token).
- **`consumeAppCheckToken: false`** (standard session token reuse).
- **`maxInstances: 5`** (hard concurrency cap to prevent runaway scaling).

### Execution Steps
1. **Rate Limit Check:** Hash client IP + App Check appId; check `zeno_rate_limits/{key}` in a Firestore transaction. Enforce:
   - Max **15 requests / hour** per visitor.
   - Max **40 requests / day** per visitor.
   - Global circuit breaker: Max **500 requests / day** site-wide (configurable in `config/zeno_limits`).
2. **Query Embedding & Vector Retrieval:**
   - Run Firestore KNN search (`findNearest`, `limit: 8`, `distanceMeasure: 'COSINE'`) against `knowledge_chunks`.
   - Also fetch `knowledge_sources/persona` so Dylan's voice and core bio are always in system context.
3. **Structured Generation (`ZenoResponseSchema`):**
   - Pass retrieved chunks, conversation history (last 6 turns), and strict system instructions to `gemini-2.5-flash` with `output: { schema: ZenoResponseSchema }`.
   - Instruct Gemini:
     - Speak in first person as **Zeno**, Dylan's digital twin (warm, grounded, witty, concise).
     - NEVER invent projects, trips, dates, or URLs not present in the retrieved context.
     - Actively attach rich `widgets[]` whenever relevant (e.g., if the user asks about travel -> attach `trip_map` or `trip_card`; if asked about projects -> attach `project_card`; if asked about experience/LinkedIn -> attach `career_timeline` or `skills_chart`).
4. **Return Typed JSON:** Angular receives `ZenoResponse` directly and renders text + interactive components.

## 4. Required Firestore Vector Index
```bash
gcloud firestore indexes composite create \
  --project=<YOUR_FIREBASE_PROJECT_ID> \
  --collection-group=knowledge_chunks \
  --query-scope=COLLECTION \
  --field-config field-path=embedding,vector-config='{"dimension":"768","flat": "{}"}'
```