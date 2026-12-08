import { PrismaClient } from "@prisma/client";

const globalForPrisma = global as unknown as { prisma: PrismaClient };
export const prisma = globalForPrisma.prisma || new PrismaClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export const SEEDED_USERS = [
  { id: "user-alice", email: "alice@ajaia.ai", name: "Alice Chen (Owner)" },
  { id: "user-bob", email: "bob@ajaia.ai", name: "Bob Patel (Teammate)" },
  { id: "user-charlie", email: "charlie@ajaia.ai", name: "Charlie Rivera (Reviewer)" },
] as const;

export async function ensureSeededUsers() {
  for (const u of SEEDED_USERS) {
    await prisma.user.upsert({
      where: { id: u.id },
      update: {},
      create: u,
    });
  }
  return prisma.user.findMany({ orderBy: { email: "asc" } });
}

export async function ensureSampleDocuments() {
  if (process.env.NODE_ENV === "test" || process.env.VITEST) {
    return;
  }

  const count = await prisma.document.count();
  if (count > 0) return;

  await ensureSeededUsers();

  await prisma.document.create({
    data: {
      title: "Welcome to Ajaia Collab Docs",
      ownerId: "user-alice",
      content: [
        "<h1>Ajaia Internal Product Brief</h1>",
        "<p>This lightweight collaborative editor demonstrates <strong>rich-text editing</strong>, <em>file import</em>, <u>persistent sharing</u>, and clear ownership controls.</p>",
        "<h2>Core Capabilities</h2>",
        "<ul>",
        "<li><strong>Create, rename, save, and reopen</strong> documents with SQLite + Prisma persistence.</li>",
        "<li><strong>Format text</strong> using Bold, Italic, Underline, Headings (H1–H3), and Bullet or Numbered lists.</li>",
        "<li><strong>Import files</strong> from <code>.txt</code>, <code>.md</code>, or <code>.docx</code> directly into editable documents.</li>",
        "<li><strong>Share with teammates</strong> as an <em>Editor</em> or read-only <em>Viewer</em>.</li>",
        "</ul>",
        "<h2>Quick Reviewer Walkthrough</h2>",
        "<ol>",
        "<li>Edit this document or click <strong>New Document</strong> in the left sidebar.</li>",
        "<li>Click <strong>Share</strong> to grant or revoke access for Bob or Charlie.</li>",
        "<li>Use the <strong>Active User</strong> switcher in the top bar to switch to Bob or Charlie and verify shared permissions.</li>",
        "</ol>",
      ].join(""),
      shares: {
        create: [
          { userId: "user-bob", role: "EDITOR" },
          { userId: "user-charlie", role: "VIEWER" },
        ],
      },
    },
  });

  await prisma.document.create({
    data: {
      title: "Q4 Engineering Sprint Plan",
      ownerId: "user-bob",
      content: [
        "<h1>Q4 Engineering Sprint Plan</h1>",
        "<p>Prepared by Bob Patel. Shared with Alice Chen as <u>read-only Viewer</u>.</p>",
        "<h2>Priorities</h2>",
        "<ol>",
        "<li>Ship reliable document persistence and schema validation.</li>",
        "<li>Harden server-side access checks for shared documents.</li>",
        "<li>Add file upload sanitization for <code>.txt</code>, <code>.md</code>, and <code>.docx</code>.</li>",
        "</ol>",
      ].join(""),
      shares: {
        create: [{ userId: "user-alice", role: "VIEWER" }],
      },
    },
  });
}
