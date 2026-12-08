import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sanitizeDocumentHtml } from "@/lib/sanitize";
import { liveDocBus } from "@/lib/live-bus";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const userId = req.nextUrl.searchParams.get("userId");

    if (!userId) {
      return NextResponse.json(
        { error: "userId query parameter is required" },
        { status: 401 }
      );
    }

    const doc = await prisma.document.findUnique({
      where: { id },
      include: { owner: true, shares: { include: { user: true } } },
    });

    if (!doc) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    const share = doc.shares.find((s) => s.userId === userId);
    const hasAccess = doc.ownerId === userId || Boolean(share);
    if (!hasAccess) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    return NextResponse.json({
      document: {
        ...doc,
        ...(share ? { sharedRole: share.role } : {}),
      },
    });
  } catch (error) {
    console.error("GET /api/documents/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to fetch document" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const { title, content, userId } = body;

    if (!userId || typeof userId !== "string") {
      return NextResponse.json(
        { error: "userId is required" },
        { status: 401 }
      );
    }

    const doc = await prisma.document.findUnique({
      where: { id },
      include: { shares: true },
    });

    if (!doc) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    const share = doc.shares.find((s) => s.userId === userId);
    const canEdit =
      doc.ownerId === userId || (share && share.role === "EDITOR");

    if (!canEdit) {
      return NextResponse.json(
        { error: "Read-only or unauthorized" },
        { status: 403 }
      );
    }

    const data: { title?: string; content?: string } = {};
    if (title !== undefined) {
      if (typeof title !== "string") {
        return NextResponse.json(
          { error: "title must be a string" },
          { status: 400 }
        );
      }
      data.title = title.trim().slice(0, 200) || "Untitled Document";
    }
    if (content !== undefined) {
      if (typeof content !== "string") {
        return NextResponse.json(
          { error: "content must be a string" },
          { status: 400 }
        );
      }
      data.content = sanitizeDocumentHtml(content);
    }

    const updated = await prisma.document.update({
      where: { id },
      data,
      include: { owner: true, shares: { include: { user: true } } },
    });

    liveDocBus.publish({
      type: "document-updated",
      documentId: id,
      updatedBy: userId,
      title: updated.title,
      content: updated.content,
      updatedAt: updated.updatedAt.toISOString(),
    });

    return NextResponse.json({
      document: {
        ...updated,
        ...(share ? { sharedRole: share.role } : {}),
      },
    });
  } catch (error) {
    console.error("PATCH /api/documents/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update document" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const userId = req.nextUrl.searchParams.get("userId");

    if (!userId) {
      return NextResponse.json(
        { error: "userId query parameter is required" },
        { status: 401 }
      );
    }

    const doc = await prisma.document.findUnique({ where: { id } });
    if (!doc) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }
    if (doc.ownerId !== userId) {
      return NextResponse.json(
        { error: "Only the document owner can delete" },
        { status: 403 }
      );
    }

    await prisma.document.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/documents/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete document" },
      { status: 500 }
    );
  }
}
