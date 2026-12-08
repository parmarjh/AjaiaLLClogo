# AI-Native Engineering Workflow Note

**Candidate:** Jatinkumar Hasmukhlal Parmar (`parmarjatin4911@gmail.com`)

## 1. AI Tools Used
- **Antigravity / Gemini:** Used for initial architectural scoping, scaffolding Next.js + Prisma boilerplate, drafting UI components, and writing Vitest integration tests.

## 2. Where AI Materially Sped Up Work
- **Project Scaffolding & Boilerplate:** Generated the Prisma schema (`User`, `Document`, `DocumentShare`), Next.js App Router API routes, and Tailwind layout structure quickly so effort could go toward product polish and edge-case hardening.
- **File Parsing Wiring:** Accelerated integrating `marked` (`.md`) and `mammoth` (`.docx`) into a single `/api/upload` endpoint.
- **Test Scaffolding:** Quickly drafted initial test structure, which was then expanded into full API route integration tests covering CRUD, sharing roles, revocation, and upload validation.

## 3. What AI-Generated Output Was Changed or Rejected
Several subtle bugs and security gaps in the initial AI-generated scaffold were caught and fixed manually:

1. **Rejected Unsanitized Upload & Plain-Text HTML Injection:**
   - The initial `/api/upload` draft interpolated `.txt` lines directly into `<p>${line}</p>` without escaping `<`/`>`, and passed `.md`/`.docx` HTML straight into the database.
   - **Fix:** Added `plainTextToHtml()` (HTML entity escaping) and `sanitizeDocumentHtml()` using `sanitize-html` on the server for all create, update, and upload paths, plus a 5 MB file-size limit and proper filename-without-extension handling.

2. **Tightened `GET /api/documents/[id]` Authorization:**
   - The initial scaffold checked `if (userId && !hasAccess)` — meaning omitting `userId` bypassed access control.
   - **Fix:** Enforced `if (!userId)` (`401`) and verified ownership or `DocumentShare` membership on `GET`, `PATCH`, `DELETE`, and `/share` (`POST` & `DELETE`). Also added share revocation (`DELETE /api/documents/[id]/share`) and role updates.

3. **Fixed TipTap v3 & React 19 Compatibility Bugs:**
   - **Duplicate extension:** TipTap v3 `@tiptap/starter-kit` already bundles `Underline`; registering `@tiptap/extension-underline` alongside it causes duplicate-extension warnings.
   - **Cursor jump & v3 signature:** The draft `Editor.tsx` called `editor.commands.setContent(clean, false)` inside a `useEffect([content])`, which fails TipTap v3's `{ emitUpdate: false }` options signature and resets cursor position while typing. Fixed to reset content only on `documentId` changes with `{ emitUpdate: false }`.
   - **Tailwind v4 typography reset:** Tailwind v4 strips default `h1`–`h3` and `ul`/`ol` list styles (and `prose` does nothing without `@tailwindcss/typography`). Added explicit `.ProseMirror` typography rules in `src/app/globals.css`.
   - **React 19 ESLint (`react-hooks/set-state-in-effect`):** Refactored initial workspace loading in `src/components/Workspace.tsx` to avoid synchronous `setState` inside `useEffect`.

4. **Pinned Prisma v6 & Resolved Vitest / `@types/node` Peer Conflict:**
   - Pinned `prisma@^6` and `@prisma/client@^6` for zero-config SQLite compatibility and upgraded `@types/node` to `^24` (matching Node v24) with `vite` installed cleanly for `vitest`.

## 4. How Correctness, UX Quality, and Reliability Were Verified
- **Automated Integration Tests (`npm test`):** 5 Vitest tests verifying document creation, renaming, rich-text updates, reopening, `EDITOR` vs. `VIEWER` enforcement (`403` on viewer edits), access revocation, `.txt` XSS escaping, `.md` conversion, unsupported `.pdf` rejection (`400`), real-time SSE `presence` + `document-updated` streaming, and ZIP archive export (`MANIFEST.json`).
- **Live Server E2E Suite (`npm run test:live`):** Exercised the running Next.js production server (`http://localhost:3000`) end-to-end across SSR, REST APIs, SSE, upload validation, and ZIP export.
- **Static, Build & CI Verification:** Verified TypeScript compilation, ESLint (`npm run lint`), Next.js production bundling (`npm run build`), and GitHub Actions CI (`ci.yml`).
