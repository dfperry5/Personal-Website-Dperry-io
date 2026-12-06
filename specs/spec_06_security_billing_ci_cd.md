# Spec 06: Security, Billing Caps & GitHub Actions CI/CD

## 1. Security Rules

### Firestore (`firestore.rules`)
- `projects/{id}` & `journal_posts/{id}`: Public `read` ONLY when `resource.data.status == 'published'` (or if requester is owner). `write` ONLY when `request.auth != null && request.auth.uid == get(/databases/$(database)/documents/config/owner).data.uid`.
- `knowledge_sources/{id}`: Owner `read/write` only.
- `knowledge_chunks/{id}` & `zeno_rate_limits/{id}`: Deny all client `read/write` (accessed exclusively by Firebase Admin SDK inside Cloud Functions).
- `config/owner`: Owner `read` only; deny client `write` (provisioned via Console/CLI).

### Cloud Storage (`storage.rules`)
- `media/{allPaths=**}`: Public `read`; owner-only `write` with max file size `10MB` and `image/*` or `application/pdf` content-type validation.

## 2. Public Zeno Protection & Hard Billing Max
Because Zeno is publicly accessible on `dperry.io`, four layers of defense protect your wallet:
1. **Firebase App Check (reCAPTCHA Enterprise):** Blocks automated bots, curl scripts, and unauthorized origins from calling `askZeno`.
2. **Per-Visitor & Global Rate Limits:** Enforced in Firestore inside `askZeno` (15/hr per visitor, 500/day global circuit breaker).
3. **Cloud Functions Concurrency Cap:** `maxInstances: 5`, `timeoutSeconds: 30`, `memory: "512MiB"`.
4. **GCP Billing Budget Alert + Automated Kill-Switch:**
   - Create a GCP Budget (e.g., **$15/month** max) with alerts at 50%, 80%, and 100%.
   - Connect the Budget to a **Cloud Pub/Sub topic** (`billing-alerts`).
   - Deploy a lightweight `billingKillSwitch` Cloud Function subscribed to `billing-alerts`: if `costAmount >= budgetAmount`, it sets `config/zeno_limits.enabled = false` in Firestore (gracefully pausing Zeno with a friendly "Zeno is resting until next month" message without taking down your static website!).

## 3. GitHub Actions CI/CD
- Triggered on every `push` to `main` (and PR validation on `pull_request`).
- Uses a GCP Service Account JSON key (`GCP_SA_KEY`) stored in GitHub Secrets.
- Path-aware jobs:
  - Builds Angular (`web/`) and deploys to **Firebase Hosting** (`dperry.io`).
  - Builds TypeScript (`functions/`) and deploys **Firebase Functions**, **Firestore Rules**, and **Storage Rules**.