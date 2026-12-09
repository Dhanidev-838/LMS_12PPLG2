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
    const { id: mapelId } = await params;
    const body: unknown = await req.json();
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Data penugasan guru tidak valid." }, { status: 400 });
    }

    const input = body as { guruId?: unknown; kelasIds?: unknown };
    const guruId = typeof input.guruId === "string" ? input.guruId : "";
    const kelasIds = Array.isArray(input.kelasIds)
      ? Array.from(new Set(input.kelasIds.filter((kelasId): kelasId is string => typeof kelasId === "string" && kelasId.length > 0)))
      : [];
    if (!guruId || kelasIds.length === 0) {
      return NextResponse.json({ error: "Pilih guru dan minimal satu kelas rombel." }, { status: 400 });
    }
    if (kelasIds.length > 500) {
      return NextResponse.json({ error: "Maksimal 500 kelas dapat dipilih sekaligus." }, { status: 400 });
    }

    const [mapel, guru, kelasList] = await Promise.all([
      db.mapel.findUnique({ where: { id: mapelId }, select: { id: true } }),
      db.user.findUnique({ where: { id: guruId }, select: { id: true, role: true } }),
      db.kelas.findMany({ where: { id: { in: kelasIds } }, select: { id: true } }),
    ]);
    if (!mapel) return NextResponse.json({ error: "Mata pelajaran tidak ditemukan." }, { status: 404 });
    if (!guru || guru.role !== "GURU") {
      return NextResponse.json({ error: "Akun yang dipilih bukan guru atau tidak ditemukan." }, { status: 404 });
    }
    if (kelasList.length !== kelasIds.length) {
      return NextResponse.json({ error: "Salah satu kelas rombel tidak ditemukan." }, { status: 404 });
    }

    const assignment = await db.kelasGuruMapel.createMany({
      data: kelasIds.map((kelasId) => ({ kelasId, guruId, mapelId })),
      skipDuplicates: true,
    });
    return NextResponse.json({
      message: `${assignment.count} penugasan guru-mapel berhasil ditambahkan.`,
      data: { ditambahkan: assignment.count, sudahTerdaftar: kelasIds.length - assignment.count },
    });
  } catch (error: unknown) {
    return errorResponse(error);
  }
}
