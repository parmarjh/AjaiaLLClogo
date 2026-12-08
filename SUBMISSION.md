# Assignment Submission — Ajaia Collab Docs

**Assignment:** Ajaia LLC — AI-Native Full Stack Developer Assignment  
**Candidate:** Jatinkumar Hasmukhlal Parmar (`parmarjatin4911@gmail.com`)  
**Repository:** https://github.com/parmarjh/AjaiaLLClogo  
**Live Deployment URL:** `<PASTE_DEPLOYED_URL_HERE>` *(tested locally via production server at `http://localhost:3000`; ready for Render/Railway/Vercel deployment)*  
**Walkthrough Video URL:** `<PASTE_UNLISTED_LOOM_OR_YOUTUBE_URL_HERE>` *(also tracked in [walkthrough_video_url.txt](./walkthrough_video_url.txt))*

---

## 1. Deliverables Manifest

| Deliverable | File / Location | Status |
| :--- | :--- | :--- |
| **Source Code** | [src/](./src), [prisma/](./prisma), [tests/](./tests), [scripts/](./scripts) | Complete |
| **Setup & Run Instructions** | [README.md](./README.md) | Complete |
| **Architecture Note** | [ARCHITECTURE.md](./ARCHITECTURE.md) | Complete |
| **AI-Native Workflow Note** | [AI_WORKFLOW.md](./AI_WORKFLOW.md) | Complete |
| **Submission Summary** | [SUBMISSION.md](./SUBMISSION.md) | Complete |
| **Walkthrough Video URL** | [walkthrough_video_url.txt](./walkthrough_video_url.txt) | Placeholder ready for recording URL |
| **GitHub Codespaces & CI** | [.devcontainer/devcontainer.json](./.devcontainer/devcontainer.json), [.github/workflows/ci.yml](./.github/workflows/ci.yml) | Complete & verified on GitHub Actions |

---

## 2. Seeded Reviewer Test Accounts & Starter Data

No passwords are required. Use the **Active User** selector in the top-right header (`src/components/Workspace.tsx`) to switch personas and verify ownership and permissions immediately:

| User ID | Display Name | Email | Default Demo Permissions |
| :--- | :--- | :--- | :--- |
| `user-alice` | Alice Chen (Owner) | `alice@ajaia.ai` | Owns *Welcome to Ajaia Collab Docs*; `VIEWER` on Bob's sprint plan |
| `user-bob` | Bob Patel (Teammate) | `bob@ajaia.ai` | `EDITOR` on Alice's welcome doc; Owns *Q4 Engineering Sprint Plan* |
| `user-charlie` | Charlie Rivera (Reviewer) | `charlie@ajaia.ai` | `VIEWER` (read-only) on Alice's welcome doc |

Starter documents are idempotently seeded on first non-test boot by `ensureSampleDocuments()` in [src/lib/prisma.ts](./src/lib/prisma.ts).

---

## 3. Implemented Capabilities (Verified End-to-End)

### A. Document Creation, Rich-Text Editing & Export
- **Create, Rename, Save, Reopen, Delete:** Full CRUD lifecycle via [src/app/api/documents/route.ts](./src/app/api/documents/route.ts) and [src/app/api/documents/[id]/route.ts](./src/app/api/documents/%5Bid%5D/route.ts).
- **Save Reliability:** Explicit **Save** button, `Ctrl/Cmd + S` keyboard shortcut, and debounced autosave (`1200ms`), with active user and active document selection persisted across browser refreshes via `localStorage` (`ajaia_docs_active_user`, `ajaia_docs_active_doc`).
- **Rich-Text Editor ([src/components/Editor.tsx](./src/components/Editor.tsx)):** TipTap v3 (`@tiptap/react` + `@tiptap/starter-kit`) supporting:
  - **Bold**, **Italic**, **Underline**
  - **Normal Text**, **Heading 1**, **Heading 2**, **Heading 3**
  - **Bulleted List**, **Numbered List**, **Blockquote**, **Undo / Redo**
  - Live word and character counter
  - Read-only enforcement when `editable` is `false` (Viewer role)
- **Preview & Multi-Format Export ([src/components/PreviewModal.tsx](./src/components/PreviewModal.tsx), [src/app/api/documents/export/route.ts](./src/app/api/documents/export/route.ts), [src/lib/export.ts](./src/lib/export.ts)):**
  - **Preview** modal with print-ready **Print / Save PDF** (`window.print()`) and single-file downloads (`.md`, `.html`, `.txt`).
  - **Download All (.zip)** in the sidebar bundles all owned (`owned/`) and shared (`shared/`) documents plus `MANIFEST.json` via `jszip`.

### B. File Upload & Sanitized Ingestion
- **Endpoint:** `POST /api/upload` ([src/app/api/upload/route.ts](./src/app/api/upload/route.ts)) + drag-and-drop / file picker in [src/components/Workspace.tsx](./src/components/Workspace.tsx).
- **Supported Formats (explicitly labeled in UI & README):** `.txt`, `.md` (parsed via `marked`), and `.docx` (parsed via `mammoth`), up to **5 MB** per file.
- **Security & Validation:** Rejects empty files, oversized files, and unsupported extensions (e.g., `.pdf`) with `400` JSON errors. Escapes plain text (`plainTextToHtml`) and sanitizes HTML (`sanitizeDocumentHtml` using `sanitize-html`) server-side to prevent stored XSS.

### C. Sharing & Role-Based Access Control
- **Relational Schema ([prisma/schema.prisma](./prisma/schema.prisma)):** `User`, `Document` (`ownerId`), and `DocumentShare` (`@@unique([documentId, userId])`, `role: "EDITOR" | "VIEWER"`).
- **UI Separation:** Sidebar clearly separates **Owned by Me** and **Shared with Me** (showing owner name and `Editor`/`Viewer` badge).
- **Share Management ([src/components/ShareModal.tsx](./src/components/ShareModal.tsx), [src/app/api/documents/[id]/share/route.ts](./src/app/api/documents/%5Bid%5D/share/route.ts)):** Owners can invite teammates by email, switch roles between `EDITOR` and `VIEWER`, and revoke access (`DELETE`).
- **Backend Enforcement:** `GET /api/documents/[id]` requires `userId` (`401`) and membership (`403`); `PATCH /api/documents/[id]` rejects `VIEWER` and non-members (`403`); `DELETE` and `/share` mutations require `doc.ownerId === userId` (`403`).

### D. Real-Time Live Sync & Collaborator Presence
- **Server-Sent Events ([src/app/api/documents/[id]/events/route.ts](./src/app/api/documents/%5Bid%5D/events/route.ts), [src/lib/live-bus.ts](./src/lib/live-bus.ts)):** Streams `presence` (15s TTL with 6s heartbeat), `document-updated`, and `shares-updated` events to authorized collaborators, displaying a `Live` indicator and active teammate names in the top bar.

---

## 4. Verification Summary

All automated checks below were executed directly against the codebase:

| Check | Command | Observed Result |
| :--- | :--- | :--- |
| **Vitest Integration Suite** | `npm test` | **5/5 tests passed** in [tests/document-workflow.test.ts](./tests/document-workflow.test.ts) (CRUD + reopen, `EDITOR`/`VIEWER` + revocation, `.txt`/`.md` XSS sanitization + `.pdf` `400`, SSE live presence + `document-updated`, ZIP export + `MANIFEST.json`). |
| **ESLint** | `npm run lint` | **0 errors, 0 warnings**. |
| **Production Build** | `npm run build` | Compiled and type-checked cleanly (`/` static + 7 dynamic API routes). |
| **Live Server E2E Suite** | `npm run test:live` | **All checks passed** against running `next start` on `http://localhost:3000` ([scripts/live-e2e.mjs](./scripts/live-e2e.mjs)). |
| **GitHub Actions CI** | `ci.yml` (`push` to `main`) | Run `48009351255` (`verify` job) **completed with `success` in 41s** (`npm ci`, `prisma db push`, `npm test`, `npm run lint`, `npm run build`). |

*Note on browser automation:* Automated Chrome DevTools click-through testing could not attach locally because Chrome remote debugging (`DevToolsActivePort`) was not enabled on the host; UI behavior was verified via SSR/API live E2E checks and production build verification, and the running app is ready for manual browser review at `http://localhost:3000`.

---

## 5. Honest Scope Status & Next 2–4 Hours Roadmap

### What Is Working
- Full document lifecycle (create, rename, rich-text edit, explicit + debounced save, reopen after refresh, delete).
- File import (`.txt`, `.md`, `.docx`) into sanitized editable documents with validation errors.
- Ownership vs. shared workspace separation, `EDITOR` vs. `VIEWER` enforcement, role updates, and access revocation.
- Real-time SSE live sync & presence indicator, Print/PDF preview, and single/bulk (`.zip`) exports.

### What Is Intentionally Incomplete / Deprioritized
- **Multi-cursor CRDT editing (Yjs):** Intentionally omitted to guarantee deterministic persistence and clean access control within the 4–6 hour timebox.
- **Production OAuth / Cookie Auth:** Replaced by a seeded 3-user switcher so reviewers can test multi-user sharing in seconds; all authorization checks still execute server-side.
- **Document Version History & Inline Comment Threads:** Deferred in favor of core reliability, file import, and bulk export.
- **Public Cloud URL & Walkthrough Recording:** Requires final deployment to Render/Railway/Vercel and recording the 3–5 minute walkthrough video.

### What I Would Build Next With Another 2–4 Hours
1. **True Concurrent Editing & Conflict Protection:** Add optimistic concurrency checks (`updatedAt` version guard on `PATCH`) and Yjs (`@tiptap/extension-collaboration`) over WebSockets for simultaneous character-level cursors.
2. **Revision Snapshots & Diffs:** Persist lightweight document snapshots on manual save/upload so owners can inspect and restore prior versions.
3. **Hosted Postgres + Auth.js:** Switch `prisma/schema.prisma` to PostgreSQL (Neon/Supabase) for serverless persistence and replace the reviewer account switcher with signed session cookies.

---

## 6. Local Quick Start

```bash
git clone https://github.com/parmarjh/AjaiaLLClogo.git
cd AjaiaLLClogo
cp .env.example .env
npm install
npx prisma db push
npm run dev
```

Open **http://localhost:3000** (or launch directly in **GitHub Codespaces** via **Code → Codespaces → Create codespace on main**).
