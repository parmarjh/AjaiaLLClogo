import { NextRequest, NextResponse } from "next/server";
import { prisma, ensureSeededUsers, ensureSampleDocuments } from "@/lib/prisma";
import { sanitizeDocumentHtml } from "@/lib/sanitize";

export async function GET(req: NextRequest) {
  try {
    await ensureSeededUsers();
    await ensureSampleDocuments();

    const userId = req.nextUrl.searchParams.get("userId") || "user-alice";

    const owned = await prisma.document.findMany({
      where: { ownerId: userId },
      include: { owner: true, shares: { include: { user: true } } },
      orderBy: { updatedAt: "desc" },
    });

    const sharedRecords = await prisma.documentShare.findMany({
      where: { userId },
      include: {
        document: {
          include: { owner: true, shares: { include: { user: true } } },
        },
      },
      orderBy: { document: { updatedAt: "desc" } },
    });

    const shared = sharedRecords.map((s) => ({
      ...s.document,
      sharedRole: s.role,
    }));

    return NextResponse.json({ owned, shared });
  } catch (error) {
    console.error("GET /api/documents error:", error);
    return NextResponse.json(
      { error: "Failed to fetch documents" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureSeededUsers();
    const body = await req.json();
    const { title, content, ownerId } = body;

    if (!ownerId || typeof ownerId !== "string") {
      return NextResponse.json(
        { error: "ownerId is required" },
        { status: 400 }
      );
    }

    const owner = await prisma.user.findUnique({ where: { id: ownerId } });
    if (!owner) {
      return NextResponse.json({ error: "Owner user not found" }, { status: 404 });
    }

    const cleanTitle =
      typeof title === "string" && title.trim().length > 0
        ? title.trim().slice(0, 200)
        : "Untitled Document";
    const cleanContent = sanitizeDocumentHtml(
      typeof content === "string" ? content : "<p></p>"
    );

    const doc = await prisma.document.create({
      data: {
        title: cleanTitle,
        content: cleanContent,
        ownerId,
      },
      include: { owner: true, shares: { include: { user: true } } },
    });

    return NextResponse.json({ document: doc }, { status: 201 });
  } catch (error) {
    console.error("POST /api/documents error:", error);
    return NextResponse.json(
      { error: "Failed to create document" },
      { status: 500 }
    );
  }
}
