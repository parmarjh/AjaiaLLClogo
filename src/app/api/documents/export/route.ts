import { NextRequest, NextResponse } from "next/server";
import JSZip from "jszip";
import { prisma, ensureSeededUsers } from "@/lib/prisma";
import {
  htmlToMarkdown,
  htmlToPlainText,
  slugifyFilename,
  wrapStandaloneHtml,
} from "@/lib/export";

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get("userId");
  try {
    await ensureSeededUsers();

    if (!userId) {
      return NextResponse.json(
        { error: "userId query parameter is required" },
        { status: 401 }
      );
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const owned = await prisma.document.findMany({
      where: { ownerId: userId },
      include: { owner: true },
      orderBy: { updatedAt: "desc" },
    });

    const sharedRecords = await prisma.documentShare.findMany({
      where: { userId },
      include: { document: { include: { owner: true } } },
    });

    const zip = new JSZip();
    const manifest: Array<{
      id: string;
      title: string;
      scope: "owned" | "shared";
      role: string;
      ownerEmail: string;
      updatedAt: string;
    }> = [];

    const addDocFiles = (
      folder: string,
      doc: { id: string; title: string; content: string; updatedAt: Date; owner: { email: string } },
      scope: "owned" | "shared",
      role: string
    ) => {
      const slug = `${slugifyFilename(doc.title)}-${doc.id.slice(-6)}`;
      zip.file(`${folder}/${slug}.md`, htmlToMarkdown(doc.title, doc.content));
      zip.file(
        `${folder}/${slug}.html`,
        wrapStandaloneHtml(doc.title, doc.content)
      );
      zip.file(`${folder}/${slug}.txt`, htmlToPlainText(doc.title, doc.content));

      manifest.push({
        id: doc.id,
        title: doc.title,
        scope,
        role,
        ownerEmail: doc.owner.email,
        updatedAt: doc.updatedAt.toISOString(),
      });
    };

    for (const doc of owned) {
      addDocFiles("owned", doc, "owned", "OWNER");
    }

    for (const share of sharedRecords) {
      addDocFiles("shared", share.document, "shared", share.role);
    }

    zip.file(
      "MANIFEST.json",
      JSON.stringify(
        {
          exportedFor: user.email,
          exportedAt: new Date().toISOString(),
          totalDocuments: manifest.length,
          documents: manifest,
        },
        null,
        2
      )
    );

    const buffer = await zip.generateAsync({ type: "nodebuffer" });
    const safeUserSlug = slugifyFilename(user.id);

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="ajaia-docs-${safeUserSlug}.zip"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("GET /api/documents/export error:", error);
    return NextResponse.json(
      { error: "Failed to export documents" },
      { status: 500 }
    );
  }
}
