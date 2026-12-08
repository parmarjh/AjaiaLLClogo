import { NextRequest, NextResponse } from "next/server";
import { prisma, ensureSeededUsers } from "@/lib/prisma";
import { plainTextToHtml, sanitizeDocumentHtml } from "@/lib/sanitize";
import mammoth from "mammoth";
import { marked } from "marked";

const ALLOWED_EXTENSIONS = [".txt", ".md", ".docx"];
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(req: NextRequest) {
  try {
    await ensureSeededUsers();
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const ownerId = (formData.get("ownerId") as string) || "user-alice";

    if (!file) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    if (file.size === 0) {
      return NextResponse.json(
        { error: "Uploaded file is empty" },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: "File exceeds maximum allowed size of 5 MB" },
        { status: 400 }
      );
    }

    const owner = await prisma.user.findUnique({ where: { id: ownerId } });
    if (!owner) {
      return NextResponse.json({ error: "Owner user not found" }, { status: 404 });
    }

    const fileName = file.name;
    const lastDot = fileName.lastIndexOf(".");
    const ext = lastDot > 0 ? fileName.slice(lastDot).toLowerCase() : "";

    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return NextResponse.json(
        {
          error: `Unsupported file type "${ext || "unknown"}". Allowed formats: ${ALLOWED_EXTENSIONS.join(", ")}`,
        },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    let htmlContent = "<p></p>";

    if (ext === ".txt") {
      htmlContent = plainTextToHtml(buffer.toString("utf-8"));
    } else if (ext === ".md") {
      const mdText = buffer.toString("utf-8");
      const rawHtml = await marked.parse(mdText);
      htmlContent = sanitizeDocumentHtml(rawHtml);
    } else if (ext === ".docx") {
      const result = await mammoth.convertToHtml({ buffer });
      htmlContent = sanitizeDocumentHtml(result.value || "<p></p>");
    }

    const baseTitle = fileName.slice(0, lastDot).trim() || "Imported Document";
    const document = await prisma.document.create({
      data: {
        title: baseTitle.slice(0, 200),
        content: htmlContent,
        ownerId,
      },
      include: { owner: true, shares: { include: { user: true } } },
    });

    return NextResponse.json({ document }, { status: 201 });
  } catch (error) {
    console.error("POST /api/upload error:", error);
    return NextResponse.json(
      { error: "Failed to parse uploaded file" },
      { status: 500 }
    );
  }
}
