import { NextResponse } from "next/server";
import { ensureSeededUsers } from "@/lib/prisma";

export async function GET() {
  try {
    const users = await ensureSeededUsers();
    return NextResponse.json({ users });
  } catch (error) {
    console.error("GET /api/users error:", error);
    return NextResponse.json(
      { error: "Failed to load users" },
      { status: 500 }
    );
  }
}
