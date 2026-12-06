# Spec 05: Private Companion Mobile CMS App (iOS / SwiftUI)

## 1. Purpose
A lightweight, private iOS app built exclusively for Dylan to capture travel reflections, snap/upload photos on the go, and publish or draft posts directly into `dperry.io` without needing a laptop.

## 2. Tech Stack
- **SwiftUI (iOS 17+)** with `@Observable` view models.
- **Firebase Apple SDK (Swift Package Manager):** `FirebaseAuth`, `FirebaseFirestore`, `FirebaseStorage`, `FirebaseFunctions`.
- **Single-User Lock:** Uses Firebase Authentication (Email/Password or Sign in with Apple) with the exact same UID stored in `config/owner`. All Firestore/Storage write rules enforce this UID.

## 3. Core Views
1. **Auth Gate (`LoginView`):**
   - Signs in Dylan; rejects any other account if UID != `config/owner.uid`.
2. **Drafts & Posts List (`PostsListView`):**
   - Real-time Firestore listener on `journal_posts` and `projects` sorted by `updatedAt DESC`.
   - Filter pills: `Drafts`, `Published`, `Travel`, `Life`, `Projects`.
   - Quick `+ New Entry` floating button (Dark Forest Green `#1E4D3B`).
3. **Mobile Post Composer (`PostEditorView`):**
   - Title, Subtitle, Category picker (`travel`, `life`, `engineering`), Tags.
   - Clean distraction-free Markdown body editor.
   - **One-Tap GPS Location Tagging:** Uses `CoreLocation` to auto-fill `tripMeta.lat`, `tripMeta.lng`, `country`, and `region` when writing from a trip.
   - **Photo Picker (`PhotosPicker`):** Select one or more photos from the iPhone Camera Roll, compress to JPEG (< 1.5MB), upload to Firebase Cloud Storage (`media/journal_posts/{postId}/`), and attach captions.
   - **Save as Draft** vs. **Publish Live** toggle. Publishing immediately updates `dperry.io` AND triggers `onJournalPostWrite` so Zeno learns about the trip within seconds.
4. **Quick Zeno Note (`QuickNoteView`):**
   - Fast scratchpad to append a new fact, book thought, or life update directly to `knowledge_sources/quick_notes` so Zeno stays current even without a full blog post.