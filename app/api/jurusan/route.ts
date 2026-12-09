import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { requireRole, FULL_CRUD_ADMIN } from "@/lib/rbac";

function errorResponse(err: unknown) {
  const name = err instanceof Error ? err.name : "";
  const message = err instanceof Error ? err.message : "Terjadi kesalahan.";
  const status = name === "UnauthorizedError" ? 401 : name === "ForbiddenError" ? 403 : 500;
  return NextResponse.json({ error: message }, { status });
}

export async function GET() {
  try {
    requireRole(await getSession(), FULL_CRUD_ADMIN);
    const data = await db.jurusan.findMany({
      include: { _count: { select: { kelasReferensi: true } } },
      orderBy: { nama: "asc" },
    });
    return NextResponse.json({ data });
  } catch (err: unknown) {
    return errorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    requireRole(await getSession(), ["SUPER_ADMIN"]);
    const body: unknown = await req.json();
    const nama = body && typeof body === "object" && "nama" in body && typeof body.nama === "string"
      ? body.nama.replace(/\s+/g, " ").trim()
      : "";
    if (nama.length < 2 || nama.length > 100) {
      return NextResponse.json({ error: "Nama jurusan harus 2–100 karakter." }, { status: 400 });
    }
    if (await db.jurusan.findUnique({ where: { nama } })) {
      return NextResponse.json({ error: "Jurusan sudah terdaftar." }, { status: 409 });
    }
    const data = await db.jurusan.create({ data: { nama }, include: { _count: { select: { kelasReferensi: true } } } });
    return NextResponse.json({ data }, { status: 201 });
  } catch (err: unknown) {
    if (err instanceof Error && "code" in err && err.code === "P2002") {
      return NextResponse.json({ error: "Jurusan sudah terdaftar." }, { status: 409 });
    }
    return errorResponse(err);
  }
}
