import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { liveDocBus, type DocumentLiveEvent } from "@/lib/live-bus";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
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
    include: { shares: true },
  });

  if (!doc) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  const hasAccess =
    doc.ownerId === userId || doc.shares.some((s) => s.userId === userId);
  if (!hasAccess) {
    return NextResponse.json({ error: "Access denied" }, { status: 403 });
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const encoder = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream({
    start(controller) {
      const send = (payload: DocumentLiveEvent) => {
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(payload)}\n\n`)
          );
        } catch {
          // Stream closed
        }
      };

      liveDocBus.touchPresence(id, {
        userId: user.id,
        name: user.name,
        email: user.email,
      });

      send({
        type: "presence",
        documentId: id,
        activeUsers: liveDocBus.getActiveUsers(id),
      });

      const unsubscribe = liveDocBus.subscribe(id, (event) => {
        send(event);
      });

      const heartbeat = setInterval(() => {
        liveDocBus.touchPresence(id, {
          userId: user.id,
          name: user.name,
          email: user.email,
        });
      }, 6000);

      cleanup = () => {
        clearInterval(heartbeat);
        unsubscribe();
        liveDocBus.removePresence(id, user.id);
      };

      req.signal.addEventListener("abort", () => {
        cleanup();
        try {
          controller.close();
        } catch {
          // Already closed
        }
      });
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
