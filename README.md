# Ajaia Collab Docs

A lightweight collaborative rich-text document editor inspired by Google Docs, built for the **Ajaia LLC — AI-Native Full Stack Developer Assignment**.

## Core Features

1. **Document Creation & Rich-Text Editing (TipTap)**
   - Create new documents, rename titles inline, save explicitly (`Save` or `Ctrl/Cmd + S`) or via automatic debounced saves, and reopen documents seamlessly across refreshes.
   - Rich-text formatting toolbar supporting **Bold**, **Italic**, **Underline**, **Paragraph / Headings (H1–H3)**, **Bulleted Lists**, **Numbered Lists**, **Blockquotes**, and **Undo / Redo**.
   - **Preview & Export:** Open a print-ready **Preview** modal (`Print / Save PDF`), download any single document as `.md`, `.html`, or `.txt`, or click **Download All (.zip)** in the sidebar to export all owned and shared documents with a `MANIFEST.json`.

2. **File Import Workflow**
   - Upload or drag-and-drop files to convert them directly into new editable documents.
   - **Supported file types:** `.txt`, `.md`, and `.docx` (up to **5 MB** per file).
   - Uploaded plain text is HTML-escaped, and Markdown / `.docx` HTML output is sanitized server-side with `sanitize-html` before persistence. Unsupported extensions or oversized files are rejected with clear `400` validation errors.

3. **Sharing & Access Control**
   - Every document has an explicit **owner** (`ownerId`) and zero or more collaborator shares (`DocumentShare`).
   - Owners can grant teammates **Editor** or **Viewer** access by email, switch collaborator roles, or revoke access.
   - Sidebar clearly separates **Owned by Me** and **Shared with Me** (displaying owner name and access role).
   - **Viewer** access enforces read-only mode in both the TipTap editor UI and `PATCH /api/documents/[id]` API (`403 Forbidden`).

4. **Database Persistence & Real-Time Live Sync**
   - Documents, formatting HTML, ownership, and sharing rules persist in **SQLite** via **Prisma** (`prisma/schema.prisma`), and active user/document selection is preserved across browser refreshes.
   - Open documents connect to `/api/documents/[id]/events` over **Server-Sent Events (SSE)** to show live collaborator presence (`Live · <Teammate> here`) and sync teammate saves in real time.

---

## Seeded Test Accounts (Reviewer Switcher)

To make testing ownership and sharing effortless without password friction, the app seeds three users automatically on first load and exposes an **Active User** switcher in the top-right navbar:

| User ID | Name | Email | Role in Demo Docs |
| :--- | :--- | :--- | :--- |
| `user-alice` | Alice Chen (Owner) | `alice@ajaia.ai` | Owns *Welcome to Ajaia Collab Docs*; Viewer on Bob's sprint plan |
| `user-bob` | Bob Patel (Teammate) | `bob@ajaia.ai` | Editor on Alice's welcome doc; Owns *Q4 Engineering Sprint Plan* |
| `user-charlie` | Charlie Rivera (Reviewer) | `charlie@ajaia.ai` | Viewer (read-only) on Alice's welcome doc |

---

## Local Setup & Run Instructions

### Prerequisites
- Node.js 20+ (tested on Node v24)
- npm 10+

### 1. Install dependencies
```bash
cd ajaia-collab-docs
npm install
```

### 2. Configure environment variables
Copy `.env.example` to `.env` (already pre-configured for local SQLite):
```bash
cp .env.example .env
```

`.env`:
```env
DATABASE_URL="file:./dev.db"
```

### 3. Initialize the database
```bash
npx prisma db push
```

### 4. Start the development server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### GitHub Codespaces (Zero-Setup Cloud Workspace)
This repository includes [.devcontainer/devcontainer.json](./.devcontainer/devcontainer.json). On GitHub, click **Code → Codespaces → Create codespace on main** to automatically install dependencies, push the SQLite schema, and forward port `3000`, then run `npm run dev`.

---

## Automated Tests & Verification

Run the integration test suite (Vitest against SQLite + Next.js App Router route handlers):
```bash
npm test
```

Run the live HTTP + SSE end-to-end verification script against a running server (`http://localhost:3000`):
```bash
npm run test:live
```

Run linting and production build check:
```bash
npm run lint
npm run build
```

---

## Deployment Notes

- **Render / Railway / Fly.io (Persistent Disk):** Works directly with SQLite by attaching a persistent volume at `/app/prisma` and running `npx prisma db push && npm run start`.
- **Vercel (Serverless):** Because serverless functions have an ephemeral filesystem, swap `provider = "sqlite"` in `prisma/schema.prisma` to `provider = "postgresql"` and set `DATABASE_URL` to a hosted Postgres database (e.g., Neon or Supabase), then run `npx prisma db push`.
