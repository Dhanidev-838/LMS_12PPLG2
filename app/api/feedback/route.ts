import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { FULL_CRUD_ADMIN, requireRole } from "@/lib/rbac";

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    requireRole(session, FULL_CRUD_ADMIN);
    const preview = request.nextUrl.searchParams.get("preview") === "1";
    const [feedback, total, newCount] = await Promise.all([
      db.feedback.findMany({
        include: {
          user: { select: { id: true, nama: true, email: true, role: true } },
        },
        orderBy: { createdAt: "desc" },
        ...(preview ? { take: 3 } : {}),
      }),
      preview ? db.feedback.count() : Promise.resolve(0),
      preview ? db.feedback.count({ where: { status: "BARU" } }) : Promise.resolve(0),
    ]);
    return NextResponse.json({
      data: feedback,
      ...(preview ? { summary: { total, newCount } } : {}),
    });
  } catch (error: unknown) {
    const name = error instanceof Error ? error.name : "";
    const message = error instanceof Error ? error.message : "Terjadi kesalahan.";
    const status = name === "UnauthorizedError" ? 401 : name === "ForbiddenError" ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    requireRole(session, ["GURU", "SISWA"]);
    const body: unknown = await request.json();
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Masukan tidak valid." }, { status: 400 });
    }
    const { kategori, pesan } = body as { kategori?: unknown; pesan?: unknown };
    if (typeof kategori !== "string" || !["BUG", "FITUR", "MATERI", "AKUN", "LAINNYA"].includes(kategori)) {
      return NextResponse.json({ error: "Kategori masukan tidak valid." }, { status: 400 });
    }
    if (typeof pesan !== "string" || pesan.trim().length < 10 || pesan.trim().length > 2000) {
      return NextResponse.json({ error: "Masukan harus 10–2000 karakter." }, { status: 400 });
    }
    const feedback = await db.feedback.create({
      data: {
        userId: session!.userId,
        role: session!.role,
        kategori,
        pesan: pesan.trim(),
      },
    });
    return NextResponse.json({ message: "Masukan berhasil dikirim.", data: feedback }, { status: 201 });
  } catch (error: unknown) {
    const name = error instanceof Error ? error.name : "";
    const message = error instanceof Error ? error.message : "Terjadi kesalahan.";
    const status = name === "UnauthorizedError" ? 401 : name === "ForbiddenError" ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
