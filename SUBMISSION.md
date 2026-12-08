# Assignment Submission — Ajaia Collab Docs

**Candidate:** Jatinkumar Hasmukhlal Parmar (`parmarjatin4911@gmail.com`)  
**Role:** AI-Native Full Stack Developer Assignment

---

## Included Deliverables
1. **Source Code (`ajaia-collab-docs/`):** Full-stack Next.js (App Router, TypeScript, Tailwind CSS) + TipTap + Prisma/SQLite application (`src/`, `prisma/`, `tests/`, `package.json`).
2. **Setup & Run Guide:** [README.md](./README.md) — local setup, supported file formats (`.txt`, `.md`, `.docx`), seeded accounts, and deployment notes.
3. **Architecture Note:** [ARCHITECTURE.md](./ARCHITECTURE.md) — prioritization rationale, data model, access control, and tradeoffs.
4. **AI Workflow Note:** [AI_WORKFLOW.md](./AI_WORKFLOW.md) — AI tools used, speedups, rejected/fixed AI outputs, and verification strategy.
5. **Walkthrough Video URL:** [walkthrough_video_url.txt](./walkthrough_video_url.txt) *(3–5 minute Loom/YouTube walkthrough)*.
6. **Live Deployment URL:** `<ADD_DEPLOYED_URL_BEFORE_FINAL_SUBMIT>`

---

## Seeded Reviewer Test Accounts
Use the **Active User** selector in the top-right navbar (no passwords needed):
- **Alice Chen (Owner):** `alice@ajaia.ai` (`user-alice`)
- **Bob Patel (Teammate):** `bob@ajaia.ai` (`user-bob`)
- **Charlie Rivera (Reviewer):** `charlie@ajaia.ai` (`user-charlie`)

---

## Status Summary

### What Is Working End-to-End
- **Document Lifecycle:** Create, rename inline, edit rich text, explicit Save (`Save` button / `Ctrl+S`), debounced autosave, delete (owner-only), and reopen across browser refreshes.
- **Rich-Text Formatting & Preview/Export:** Bold, Italic, Underline, Paragraph / H1 / H2 / H3, Bulleted & Numbered lists, Blockquotes, Undo / Redo, print-ready **Preview (`Print / Save PDF`)**, single-document downloads (`.md`, `.html`, `.txt`), and **Download All (`.zip`)** archive export (`/api/documents/export`).
- **File Import:** Drag-and-drop or file picker upload for `.txt`, `.md`, and `.docx` (max 5 MB), converted into sanitized, editable documents with clear validation errors for unsupported types.
- **Sharing & Permissions:** Owner vs. Shared with Me sidebar separation, role-based sharing (`EDITOR` and `VIEWER`), role updates, access revocation, read-only enforcement in TipTap UI and `PATCH /api/documents/[id]` (`403`).
- **Real-Time Live Sync & Presence:** Server-Sent Events (`/api/documents/[id]/events`) stream active collaborator presence (`Live` indicator in header) and push saved teammate edits and permission updates in real time.
- **Automated Tests:** Vitest integration suite (`tests/document-workflow.test.ts`, 4 tests) and live server HTTP+SSE E2E script (`npm run test:live` / `scripts/live-e2e.mjs`).

### What Is Intentionally Incomplete
- Real-time multi-cursor WebSocket/CRDT editing (Yjs)
- Threaded comments and document version history
- Production OAuth / session cookie authentication (replaced by seeded reviewer switcher for rapid testing)

### What I Would Build Next With Another 2–4 Hours
1. **Near-real-time collaboration & conflict protection:** Add `updatedAt` optimistic concurrency checks on `PATCH` plus lightweight polling or WebSocket/Yjs presence indicators.
2. **Version history & PDF export:** Snapshot document revisions on save and add clean print/PDF export.
3. **Authentication & hosted Postgres:** Swap the seeded switcher for Auth.js/Clerk sessions and connect Prisma to Supabase/Neon Postgres for serverless persistence.
