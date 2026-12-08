# Architecture Note — Ajaia Collab Docs

## 1. Prioritization & Product Philosophy

Under a 4–6 hour timebox, I prioritized **reliability, clear access boundaries, and a crisp editing/sharing loop** over broad, shallow feature coverage. Every core workflow—creating, formatting, importing, saving, refreshing, sharing, and enforcing permissions—works end to end with real database persistence.

---

## 2. Tech Stack & Key Decisions

| Layer | Choice | Rationale |
| :--- | :--- | :--- |
| **Full-Stack Framework** | Next.js (App Router, TypeScript) | Single repository for React UI and REST API route handlers; zero CORS configuration; fast production deployment. |
| **Rich-Text Editor** | TipTap v3 (`@tiptap/react`, `@tiptap/starter-kit`) | Mature ProseMirror wrapper with native Bold, Italic, Underline, Headings (H1–H3), Bullet/Numbered Lists, Undo/Redo, and clean HTML persistence. |
| **Database & ORM** | Prisma v6 + SQLite | Zero-config local setup for reviewers (`file:./dev.db`), strong relational modeling (`User`, `Document`, `DocumentShare`), and trivial migration to PostgreSQL via `DATABASE_URL`. |
| **File Parsing & Security** | `marked` (`.md`), `mammoth` (`.docx`), `sanitize-html` | Converts uploaded files directly into TipTap-compatible HTML while stripping unsafe tags/attributes server-side to prevent stored XSS. |
| **Testing** | Vitest | Fast, zero-browser-flakiness integration tests exercising the actual API route handlers and Prisma persistence layer. |

---

## 3. Data Model & Authorization Design

Three relational models in `prisma/schema.prisma`:

- **`User`**: Represents collaborators (`id`, `email`, `name`). Three test accounts are idempotently seeded on startup (`ensureSeededUsers`).
- **`Document`**: Stores `title`, sanitized HTML `content`, `ownerId`, and timestamps.
- **`DocumentShare`**: Join table (`documentId`, `userId`, `role: "EDITOR" | "VIEWER"`) with a unique constraint on `(documentId, userId)` and cascade deletes.

### Server-Side Permission Rules
Even though authentication is simulated via a reviewer account switcher for fast evaluation, **authorization is strictly enforced in backend route handlers**:
- `GET /api/documents/[id]`: Requires `userId` and verifies `doc.ownerId === userId` or an existing `DocumentShare` record (`401`/`403` otherwise).
- `PATCH /api/documents/[id]`: Only permits edits from the owner or collaborators with `role === "EDITOR"`; `VIEWER` users receive `403 Read-only or unauthorized` and see a disabled read-only canvas in the UI.
- `DELETE /api/documents/[id]` and `/api/documents/[id]/share` (`POST`/`DELETE`): Restricted strictly to `doc.ownerId === userId`.

---

## 4. Intentional Scope Cuts & Tradeoffs

1. **Simulated Account Switcher instead of Full Auth (OAuth/JWT):**
   - *Tradeoff:* Allows a reviewer to test multi-user sharing in 5 seconds without creating multiple accounts or logging out/in.
   - *Production Path:* Replace the `userId` query/body parameter with a verified session cookie (e.g., NextAuth/Auth.js or Clerk) read via server-side `getSession()`.

2. **Explicit Save + Debounced Autosave instead of Real-Time CRDT Sync (Yjs/WebSockets):**
   - *Tradeoff:* Building conflict-free multi-cursor WebSocket state in 4–6 hours risks brittle edge cases and requires stateful WebSocket infrastructure. Debounced autosave + explicit `Save` (`Ctrl/Cmd + S`) delivers predictable persistence cleanly.
   - *Production Path:* Layer TipTap's `Collaboration` extension + Yjs (`y-websocket` or Hocuspocus) on top of the existing document model.

3. **File Import into Editable Documents vs. Arbitrary Binary Attachments:**
   - *Tradeoff:* Turning `.txt`, `.md`, and `.docx` into editable rich-text documents keeps the workflow centered on writing and avoids needing external object storage (S3/R2).

4. **HTML String Storage vs. TipTap JSON:**
   - *Tradeoff:* Storing sanitized HTML makes `.md` and `.docx` imports straightforward and works seamlessly with `sanitize-html`. For granular block-level comments or structured diffs later, storing TipTap JSON alongside HTML would be preferred.
