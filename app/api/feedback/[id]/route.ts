import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { FULL_CRUD_ADMIN, requireRole } from "@/lib/rbac";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const session = await getSession();
    requireRole(session, FULL_CRUD_ADMIN);
    const { id } = await params;
    const body: unknown = await request.json();
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Balasan tidak valid." }, { status: 400 });
    }
    const { status, adminReply } = body as { status?: unknown; adminReply?: unknown };
    if (status !== undefined && !["BARU", "DIPROSES", "SELESAI"].includes(String(status))) {
      return NextResponse.json({ error: "Status feedback tidak valid." }, { status: 400 });
    }
    if (adminReply !== undefined && (typeof adminReply !== "string" || adminReply.length > 2000)) {
      return NextResponse.json({ error: "Balasan maksimal 2000 karakter." }, { status: 400 });
    }
    const feedback = await db.feedback.update({
      where: { id },
      data: {
        status: status as "BARU" | "DIPROSES" | "SELESAI" | undefined,
        adminReply: adminReply === undefined ? undefined : adminReply.trim() || null,
      },
    });
    return NextResponse.json({ message: "Feedback diperbarui.", data: feedback });
  } catch (error: unknown) {
    const name = error instanceof Error ? error.name : "";
    const message = error instanceof Error ? error.message : "Terjadi kesalahan.";
    const status = name === "UnauthorizedError" ? 401 : name === "ForbiddenError" ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  try {
    const session = await getSession();
    requireRole(session, FULL_CRUD_ADMIN);
    const { id } = await params;
    const existing = await db.feedback.findUnique({ where: { id }, select: { id: true } });
    if (!existing) return NextResponse.json({ error: "Masukan tidak ditemukan." }, { status: 404 });
    await db.feedback.delete({ where: { id } });
    return NextResponse.json({ message: "Masukan berhasil dihapus." });
  } catch (error: unknown) {
    const name = error instanceof Error ? error.name : "";
    const message = error instanceof Error ? error.message : "Terjadi kesalahan.";
    const status = name === "UnauthorizedError" ? 401 : name === "ForbiddenError" ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
