import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { requireRole, FULL_CRUD_ADMIN, ForbiddenError, UnauthorizedError } from "@/lib/rbac";

type Params = { params: Promise<{ id: string }> };

function errorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : "Terjadi kesalahan.";
  const status = error instanceof UnauthorizedError ? 401 : error instanceof ForbiddenError ? 403 : 500;
  return NextResponse.json({ error: message }, { status });
}

export async function POST(req: NextRequest, { params }: Params) {
  try {
    requireRole(await getSession(), FULL_CRUD_ADMIN);

    const { id: kelasId } = await params;
    const body: unknown = await req.json();
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Data guru tidak valid." }, { status: 400 });
    }

    const { guruId, mapelId } = body as { guruId?: unknown; mapelId?: unknown };
    if (typeof guruId !== "string" || !guruId || typeof mapelId !== "string" || !mapelId) {
      return NextResponse.json({ error: "Guru dan mata pelajaran wajib dipilih." }, { status: 400 });
    }

    const [kelas, guru, mapel] = await Promise.all([
      db.kelas.findUnique({ where: { id: kelasId }, select: { id: true } }),
      db.user.findUnique({ where: { id: guruId }, select: { id: true, role: true } }),
      db.mapel.findUnique({ where: { id: mapelId }, select: { id: true } }),
    ]);

    if (!kelas) return NextResponse.json({ error: "Kelas tujuan tidak ditemukan." }, { status: 404 });
    if (!guru || guru.role !== "GURU") {
      return NextResponse.json({ error: "Akun yang dipilih bukan guru atau tidak ditemukan." }, { status: 400 });
    }
    if (!mapel) return NextResponse.json({ error: "Mata pelajaran tidak ditemukan." }, { status: 404 });

    const assignment = await db.kelasGuruMapel.upsert({
      where: { kelasId_guruId_mapelId: { kelasId, guruId, mapelId } },
      create: { kelasId, guruId, mapelId },
      update: {},
    });

    return NextResponse.json({
      message: "Guru berhasil ditambahkan ke kelas.",
      data: assignment,
    });
  } catch (error: unknown) {
    return errorResponse(error);
  }
}

export async function DELETE(req: NextRequest, { params }: Params) {
  try {
    requireRole(await getSession(), FULL_CRUD_ADMIN);

    const { id: kelasId } = await params;
    const body: unknown = await req.json();
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Data penugasan guru tidak valid." }, { status: 400 });
    }

    const { guruId } = body as { guruId?: unknown };
    if (typeof guruId !== "string" || !guruId) {
      return NextResponse.json({ error: "Guru wajib dipilih." }, { status: 400 });
    }

    const result = await db.kelasGuruMapel.deleteMany({ where: { kelasId, guruId } });
    if (result.count === 0) {
      return NextResponse.json({ error: "Penugasan guru tidak ditemukan di kelas ini." }, { status: 404 });
    }

    return NextResponse.json({ message: "Guru berhasil dikeluarkan dari kelas." });
  } catch (error: unknown) {
    return errorResponse(error);
  }
}
