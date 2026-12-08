import assert from "node:assert/strict";

const base = process.env.BASE_URL || "http://localhost:3000";

async function main() {
  console.log(`Running live E2E checks against ${base}...`);

  // 1. SSR HTML check
  const home = await fetch(`${base}/`);
  assert.equal(home.status, 200);
  const html = await home.text();
  assert.ok(html.includes("Ajaia"), "Home page should render Ajaia Docs");
  console.log("✓ GET / -> 200 OK");

  // 2. Seeded users
  const usersRes = await fetch(`${base}/api/users`);
  assert.equal(usersRes.status, 200);
  const { users } = await usersRes.json();
  assert.equal(users.length, 3);
  console.log("✓ GET /api/users -> 3 seeded users");

  // 3. Create document as Alice
  const createRes = await fetch(`${base}/api/documents`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: "Live HTTP E2E Doc",
      content: "<h1>Live Test</h1><p>Initial</p>",
      ownerId: "user-alice",
    }),
  });
  assert.equal(createRes.status, 201);
  const { document: created } = await createRes.json();
  console.log(`✓ POST /api/documents -> created ${created.id}`);

  // 4. Share with Bob (EDITOR) & Charlie (VIEWER)
  const shareBob = await fetch(`${base}/api/documents/${created.id}/share`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ownerId: "user-alice",
      targetEmail: "bob@ajaia.ai",
      role: "EDITOR",
    }),
  });
  assert.equal(shareBob.status, 200);

  const shareCharlie = await fetch(`${base}/api/documents/${created.id}/share`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ownerId: "user-alice",
      targetEmail: "charlie@ajaia.ai",
      role: "VIEWER",
    }),
  });
  assert.equal(shareCharlie.status, 200);
  console.log("✓ POST /api/documents/[id]/share -> granted EDITOR + VIEWER");

  // 5. Connect real SSE stream as Bob & push live edit as Alice
  const ac = new AbortController();
  const sseRes = await fetch(
    `${base}/api/documents/${created.id}/events?userId=user-bob`,
    { signal: ac.signal }
  );
  assert.equal(sseRes.status, 200);
  const reader = sseRes.body.getReader();
  const dec = new TextDecoder();

  const chunk1 = dec.decode((await reader.read()).value);
  assert.ok(chunk1.includes('"type":"presence"'), "Expected SSE presence event");

  const patchRes = await fetch(`${base}/api/documents/${created.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      userId: "user-alice",
      title: "Live HTTP E2E Doc v2",
      content: "<h1>Live Test</h1><ul><li>Synced!</li></ul>",
    }),
  });
  assert.equal(patchRes.status, 200);

  const chunk2 = dec.decode((await reader.read()).value);
  assert.ok(
    chunk2.includes('"type":"document-updated"') &&
      chunk2.includes("Live HTTP E2E Doc v2"),
    "Expected live SSE document-updated event"
  );
  ac.abort();
  console.log("✓ GET /api/documents/[id]/events -> live SSE presence + update verified");

  // 6. Verify Charlie (VIEWER) is blocked from PATCH (403)
  const charliePatch = await fetch(`${base}/api/documents/${created.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      userId: "user-charlie",
      content: "<p>Blocked</p>",
    }),
  });
  assert.equal(charliePatch.status, 403);
  console.log("✓ PATCH as VIEWER -> 403 Forbidden enforced");

  // 7. File upload (.md & invalid .pdf)
  const mdForm = new FormData();
  mdForm.append(
    "file",
    new File(["# Uploaded Live\n- Works"], "live-upload.md", {
      type: "text/markdown",
    })
  );
  mdForm.append("ownerId", "user-alice");
  const uploadOk = await fetch(`${base}/api/upload`, {
    method: "POST",
    body: mdForm,
  });
  assert.equal(uploadOk.status, 201);
  const { document: uploaded } = await uploadOk.json();

  const pdfForm = new FormData();
  pdfForm.append(
    "file",
    new File(["%PDF"], "bad.pdf", { type: "application/pdf" })
  );
  pdfForm.append("ownerId", "user-alice");
  const uploadBad = await fetch(`${base}/api/upload`, {
    method: "POST",
    body: pdfForm,
  });
  assert.equal(uploadBad.status, 400);
  console.log("✓ POST /api/upload -> .md imported (201), .pdf rejected (400)");

  // 8. Export all accessible documents as ZIP
  const zipRes = await fetch(`${base}/api/documents/export?userId=user-alice`);
  assert.equal(zipRes.status, 200);
  assert.equal(zipRes.headers.get("content-type"), "application/zip");
  const zipBytes = await zipRes.arrayBuffer();
  assert.ok(zipBytes.byteLength > 100, "Expected non-empty ZIP export");
  console.log("✓ GET /api/documents/export -> ZIP archive verified");

  // 9. Cleanup
  assert.equal(
    (
      await fetch(`${base}/api/documents/${created.id}?userId=user-alice`, {
        method: "DELETE",
      })
    ).status,
    200
  );
  assert.equal(
    (
      await fetch(`${base}/api/documents/${uploaded.id}?userId=user-alice`, {
        method: "DELETE",
      })
    ).status,
    200
  );
  console.log("✓ Cleanup complete — ALL_LIVE_E2E_CHECKS_PASSED");
}

main().catch((err) => {
  console.error("Live E2E failed:", err);
  process.exit(1);
});
