import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { liveDocBus } from "@/lib/live-bus";

const VALID_ROLES = new Set(["EDITOR", "VIEWER"]);

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { ownerId, targetEmail, role = "EDITOR" } = await req.json();

    if (!ownerId || !targetEmail) {
      return NextResponse.json(
        { error: "ownerId and targetEmail are required" },
        { status: 400 }
      );
    }

    if (!VALID_ROLES.has(role)) {
      return NextResponse.json(
        { error: "Invalid role. Must be EDITOR or VIEWER" },
        { status: 400 }
      );
    }

    const doc = await prisma.document.findUnique({ where: { id } });
    if (!doc) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }
    if (doc.ownerId !== ownerId) {
      return NextResponse.json(
        { error: "Only the document owner can manage sharing" },
        { status: 403 }
      );
    }

    const targetUser = await prisma.user.findUnique({
      where: { email: String(targetEmail).toLowerCase().trim() },
    });
    if (!targetUser) {
      return NextResponse.json(
        { error: "No user found with that email address" },
        { status: 404 }
      );
    }
    if (targetUser.id === ownerId) {
      return NextResponse.json(
        { error: "You already own this document" },
        { status: 400 }
      );
    }

    const share = await prisma.documentShare.upsert({
      where: { documentId_userId: { documentId: id, userId: targetUser.id } },
      update: { role },
      create: { documentId: id, userId: targetUser.id, role },
      include: { user: true },
    });

    liveDocBus.publish({
      type: "shares-updated",
      documentId: id,
      updatedBy: ownerId,
    });

    return NextResponse.json({ share });
  } catch (error) {
    console.error("POST /api/documents/[id]/share error:", error);
    return NextResponse.json(
      { error: "Failed to share document" },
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
    const ownerId = req.nextUrl.searchParams.get("ownerId");
    const targetUserId = req.nextUrl.searchParams.get("userId");

    if (!ownerId || !targetUserId) {
      return NextResponse.json(
        { error: "ownerId and userId are required" },
        { status: 400 }
      );
    }

    const doc = await prisma.document.findUnique({ where: { id } });
    if (!doc) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }
    if (doc.ownerId !== ownerId) {
      return NextResponse.json(
        { error: "Only the document owner can revoke access" },
        { status: 403 }
      );
    }

    await prisma.documentShare.deleteMany({
      where: { documentId: id, userId: targetUserId },
    });

    liveDocBus.publish({
      type: "shares-updated",
      documentId: id,
      updatedBy: ownerId,
    });

    return NextResponse.json({ revoked: true });
  } catch (error) {
    console.error("DELETE /api/documents/[id]/share error:", error);
    return NextResponse.json(
      { error: "Failed to revoke share access" },
      { status: 500 }
    );
  }
}
