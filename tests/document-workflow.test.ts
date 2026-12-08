import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { NextRequest } from "next/server";
import { prisma, ensureSeededUsers } from "../src/lib/prisma";
import {
  GET as listDocuments,
  POST as createDocument,
} from "../src/app/api/documents/route";
import {
  GET as getDocument,
  PATCH as updateDocument,
  DELETE as deleteDocument,
} from "../src/app/api/documents/[id]/route";
import {
  POST as shareDocument,
  DELETE as revokeShare,
} from "../src/app/api/documents/[id]/share/route";
import { GET as streamDocumentEvents } from "../src/app/api/documents/[id]/events/route";
import { GET as exportDocumentsZip } from "../src/app/api/documents/export/route";
import { POST as uploadFile } from "../src/app/api/upload/route";
import JSZip from "jszip";

const createdDocIds: string[] = [];

describe("Ajaia Collab Docs Full-Stack API & Persistence", () => {
  beforeAll(async () => {
    await ensureSeededUsers();
  });

  afterAll(async () => {
    if (createdDocIds.length > 0) {
      await prisma.document.deleteMany({
        where: { id: { in: createdDocIds } },
      });
    }
  });

  it("creates, renames, updates rich-text content, and reopens a document", async () => {
    const createReq = new NextRequest("http://localhost:3000/api/documents", {
      method: "POST",
      body: JSON.stringify({
        title: "Product Spec Draft",
        content: "<h1>Overview</h1><p>Initial text</p>",
        ownerId: "user-alice",
      }),
      headers: { "Content-Type": "application/json" },
    });

    const createRes = await createDocument(createReq);
    expect(createRes.status).toBe(201);
    const { document: created } = await createRes.json();
    createdDocIds.push(created.id);
    expect(created.title).toBe("Product Spec Draft");

    const patchReq = new NextRequest(
      `http://localhost:3000/api/documents/${created.id}`,
      {
        method: "PATCH",
        body: JSON.stringify({
          userId: "user-alice",
          title: "Product Spec v2",
          content: "<h1>Overview</h1><ul><li><strong>Updated</strong></li></ul>",
        }),
        headers: { "Content-Type": "application/json" },
      }
    );

    const patchRes = await updateDocument(patchReq, {
      params: Promise.resolve({ id: created.id }),
    });
    expect(patchRes.status).toBe(200);

    const getReq = new NextRequest(
      `http://localhost:3000/api/documents/${created.id}?userId=user-alice`
    );
    const getRes = await getDocument(getReq, {
      params: Promise.resolve({ id: created.id }),
    });
    expect(getRes.status).toBe(200);
    const { document: reopened } = await getRes.json();
    expect(reopened.title).toBe("Product Spec v2");
    expect(reopened.content).toContain("<strong>Updated</strong>");
  });

  it("enforces ownership, Editor vs Viewer sharing permissions, and revocation", async () => {
    const createRes = await createDocument(
      new NextRequest("http://localhost:3000/api/documents", {
        method: "POST",
        body: JSON.stringify({
          title: "Shared Strategy Doc",
          content: "<p>Confidential</p>",
          ownerId: "user-alice",
        }),
        headers: { "Content-Type": "application/json" },
      })
    );
    const { document: doc } = await createRes.json();
    createdDocIds.push(doc.id);

    // Unshared user cannot read document
    const deniedGet = await getDocument(
      new NextRequest(
        `http://localhost:3000/api/documents/${doc.id}?userId=user-bob`
      ),
      { params: Promise.resolve({ id: doc.id }) }
    );
    expect(deniedGet.status).toBe(403);

    // Share with Bob (EDITOR) and Charlie (VIEWER)
    const shareBob = await shareDocument(
      new NextRequest(`http://localhost:3000/api/documents/${doc.id}/share`, {
        method: "POST",
        body: JSON.stringify({
          ownerId: "user-alice",
          targetEmail: "bob@ajaia.ai",
          role: "EDITOR",
        }),
        headers: { "Content-Type": "application/json" },
      }),
      { params: Promise.resolve({ id: doc.id }) }
    );
    expect(shareBob.status).toBe(200);

    const shareCharlie = await shareDocument(
      new NextRequest(`http://localhost:3000/api/documents/${doc.id}/share`, {
        method: "POST",
        body: JSON.stringify({
          ownerId: "user-alice",
          targetEmail: "charlie@ajaia.ai",
          role: "VIEWER",
        }),
        headers: { "Content-Type": "application/json" },
      }),
      { params: Promise.resolve({ id: doc.id }) }
    );
    expect(shareCharlie.status).toBe(200);

    // Bob sees it in shared list and can edit
    const bobListRes = await listDocuments(
      new NextRequest("http://localhost:3000/api/documents?userId=user-bob")
    );
    const bobList = await bobListRes.json();
    expect(
      bobList.shared.some(
        (d: { id: string; sharedRole: string }) =>
          d.id === doc.id && d.sharedRole === "EDITOR"
      )
    ).toBe(true);

    const bobEditRes = await updateDocument(
      new NextRequest(`http://localhost:3000/api/documents/${doc.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          userId: "user-bob",
          content: "<p>Edited by Bob</p>",
        }),
        headers: { "Content-Type": "application/json" },
      }),
      { params: Promise.resolve({ id: doc.id }) }
    );
    expect(bobEditRes.status).toBe(200);

    // Charlie (VIEWER) cannot edit or delete
    const charlieEditRes = await updateDocument(
      new NextRequest(`http://localhost:3000/api/documents/${doc.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          userId: "user-charlie",
          content: "<p>Should fail</p>",
        }),
        headers: { "Content-Type": "application/json" },
      }),
      { params: Promise.resolve({ id: doc.id }) }
    );
    expect(charlieEditRes.status).toBe(403);

    const bobDeleteRes = await deleteDocument(
      new NextRequest(
        `http://localhost:3000/api/documents/${doc.id}?userId=user-bob`,
        { method: "DELETE" }
      ),
      { params: Promise.resolve({ id: doc.id }) }
    );
    expect(bobDeleteRes.status).toBe(403);

    // Owner revokes Charlie's access
    const revokeRes = await revokeShare(
      new NextRequest(
        `http://localhost:3000/api/documents/${doc.id}/share?ownerId=user-alice&userId=user-charlie`,
        { method: "DELETE" }
      ),
      { params: Promise.resolve({ id: doc.id }) }
    );
    expect(revokeRes.status).toBe(200);

    const charlieAfterRevoke = await getDocument(
      new NextRequest(
        `http://localhost:3000/api/documents/${doc.id}?userId=user-charlie`
      ),
      { params: Promise.resolve({ id: doc.id }) }
    );
    expect(charlieAfterRevoke.status).toBe(403);
  });

  it("imports .txt and .md files safely and rejects unsupported file types", async () => {
    // .txt with potential XSS payload
    const txtForm = new FormData();
    txtForm.append(
      "file",
      new File(["Hello <script>alert(1)</script>"], "notes.txt", {
        type: "text/plain",
      })
    );
    txtForm.append("ownerId", "user-alice");

    const txtRes = await uploadFile(
      new NextRequest("http://localhost:3000/api/upload", {
        method: "POST",
        body: txtForm,
      })
    );
    expect(txtRes.status).toBe(201);
    const { document: txtDoc } = await txtRes.json();
    createdDocIds.push(txtDoc.id);
    expect(txtDoc.title).toBe("notes");
    expect(txtDoc.content).not.toContain("<script>");
    expect(txtDoc.content).toContain("&lt;script&gt;");

    // .md conversion + sanitization
    const mdForm = new FormData();
    mdForm.append(
      "file",
      new File(
        ["# Weekly Update\n\n- Shipped MVP\n<script>bad()</script>"],
        "weekly-update.md",
        { type: "text/markdown" }
      )
    );
    mdForm.append("ownerId", "user-bob");

    const mdRes = await uploadFile(
      new NextRequest("http://localhost:3000/api/upload", {
        method: "POST",
        body: mdForm,
      })
    );
    expect(mdRes.status).toBe(201);
    const { document: mdDoc } = await mdRes.json();
    createdDocIds.push(mdDoc.id);
    expect(mdDoc.title).toBe("weekly-update");
    expect(mdDoc.content).toContain("<h1>Weekly Update</h1>");
    expect(mdDoc.content).toContain("<li>Shipped MVP</li>");
    expect(mdDoc.content).not.toContain("<script>");

    // Unsupported extension (.pdf)
    const pdfForm = new FormData();
    pdfForm.append(
      "file",
      new File(["%PDF-1.4 dummy"], "report.pdf", { type: "application/pdf" })
    );
    pdfForm.append("ownerId", "user-alice");

    const pdfRes = await uploadFile(
      new NextRequest("http://localhost:3000/api/upload", {
        method: "POST",
        body: pdfForm,
      })
    );
    expect(pdfRes.status).toBe(400);
    const errBody = await pdfRes.json();
    expect(errBody.error).toContain("Unsupported file type");
  });

  it("streams real-time presence and document-updated SSE events to connected collaborators", async () => {
    const createRes = await createDocument(
      new NextRequest("http://localhost:3000/api/documents", {
        method: "POST",
        body: JSON.stringify({
          title: "Live Sync Test Doc",
          content: "<p>v1</p>",
          ownerId: "user-alice",
        }),
        headers: { "Content-Type": "application/json" },
      })
    );
    const { document: doc } = await createRes.json();
    createdDocIds.push(doc.id);

    await shareDocument(
      new NextRequest(`http://localhost:3000/api/documents/${doc.id}/share`, {
        method: "POST",
        body: JSON.stringify({
          ownerId: "user-alice",
          targetEmail: "bob@ajaia.ai",
          role: "EDITOR",
        }),
        headers: { "Content-Type": "application/json" },
      }),
      { params: Promise.resolve({ id: doc.id }) }
    );

    const abortController = new AbortController();
    const sseRes = await streamDocumentEvents(
      new NextRequest(
        `http://localhost:3000/api/documents/${doc.id}/events?userId=user-bob`,
        { signal: abortController.signal }
      ),
      { params: Promise.resolve({ id: doc.id }) }
    );

    expect(sseRes.status).toBe(200);
    expect(sseRes.headers.get("Content-Type")).toContain("text/event-stream");

    const reader = sseRes.body!.getReader();
    const decoder = new TextDecoder();

    // First chunk should contain presence for Bob
    const firstChunk = await reader.read();
    const firstText = decoder.decode(firstChunk.value);
    expect(firstText).toContain('"type":"presence"');
    expect(firstText).toContain("user-bob");

    // Alice saves an edit -> Bob's SSE stream should receive document-updated
    await updateDocument(
      new NextRequest(`http://localhost:3000/api/documents/${doc.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          userId: "user-alice",
          title: "Live Sync Test Doc v2",
          content: "<p>v2 live</p>",
        }),
        headers: { "Content-Type": "application/json" },
      }),
      { params: Promise.resolve({ id: doc.id }) }
    );

    const secondChunk = await reader.read();
    const secondText = decoder.decode(secondChunk.value);
    expect(secondText).toContain('"type":"document-updated"');
    expect(secondText).toContain("Live Sync Test Doc v2");

    abortController.abort();
    await reader.cancel();
  });

  it("exports all owned and shared documents for a user as a ZIP archive", async () => {
    const createRes = await createDocument(
      new NextRequest("http://localhost:3000/api/documents", {
        method: "POST",
        body: JSON.stringify({
          title: "Zip Export Check",
          content: "<h1>Heading</h1><p>Export body</p>",
          ownerId: "user-alice",
        }),
        headers: { "Content-Type": "application/json" },
      })
    );
    const { document: doc } = await createRes.json();
    createdDocIds.push(doc.id);

    const exportRes = await exportDocumentsZip(
      new NextRequest(
        "http://localhost:3000/api/documents/export?userId=user-alice"
      )
    );
    expect(exportRes.status).toBe(200);
    expect(exportRes.headers.get("Content-Type")).toBe("application/zip");

    const buf = Buffer.from(await exportRes.arrayBuffer());
    const zip = await JSZip.loadAsync(buf);
    expect(zip.file("MANIFEST.json")).toBeTruthy();

    const manifestText = await zip.file("MANIFEST.json")!.async("text");
    const manifest = JSON.parse(manifestText);
    expect(
      manifest.documents.some(
        (d: { id: string; scope: string }) =>
          d.id === doc.id && d.scope === "owned"
      )
    ).toBe(true);

    const mdFile = Object.keys(zip.files).find(
      (name) => name.startsWith("owned/zip-export-check-") && name.endsWith(".md")
    );
    expect(mdFile).toBeTruthy();
    const mdContent = await zip.file(mdFile!)!.async("text");
    expect(mdContent).toContain("# Heading");
  });
});
