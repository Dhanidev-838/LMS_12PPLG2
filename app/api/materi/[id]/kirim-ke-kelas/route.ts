import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { requireRole } from "@/lib/rbac";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, { params }: Params) {
  try {
    const session = await getSession();
    requireRole(session, ["GURU", "SUPER_ADMIN"]);
    const { id } = await params;
    const body: unknown = await request.json();
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Kelas tujuan tidak valid." }, { status: 400 });
    }
    const { kelasIds } = body as { kelasIds?: unknown };
    if (!Array.isArray(kelasIds) || kelasIds.length === 0) {
      return NextResponse.json({ error: "Pilih minimal 1 kelas tujuan." }, { status: 400 });
    }
    const selectedIds = [...new Set(kelasIds.filter((id): id is string => typeof id === "string" && id.length > 0))];
    if (selectedIds.length === 0) {
      return NextResponse.json({ error: "Pilih minimal 1 kelas tujuan." }, { status: 400 });
    }

    const materi = await db.materi.findUnique({ where: { id }, select: { id: true, guruId: true } });
    if (!materi) return NextResponse.json({ error: "Materi tidak ditemukan." }, { status: 404 });
    if (session!.role !== "SUPER_ADMIN" && materi.guruId !== session!.userId) {
      return NextResponse.json({ error: "Bukan materi milik anda." }, { status: 403 });
    }

    const validKelas = await db.kelas.findMany({
      where: {
        id: { in: selectedIds },
        ...(session!.role === "GURU" ? { guruMapel: { some: { guruId: session!.userId } } } : {}),
      },
      select: { id: true },
    });
    if (validKelas.length !== selectedIds.length) {
      return NextResponse.json({ error: "Salah satu kelas tujuan tidak valid atau tidak dapat diakses." }, { status: 400 });
    }

    const result = await db.materiKelas.createMany({
      data: selectedIds.map((kelasId) => ({ materiId: id, kelasId })),
      skipDuplicates: true,
    });
    return NextResponse.json({
      message: "Materi berhasil dikirim.",
      data: { ditambahkan: result.count },
    });
  } catch (error: unknown) {
    const name = error instanceof Error ? error.name : "";
    const message = error instanceof Error ? error.message : "Terjadi kesalahan.";
    const status = name === "UnauthorizedError" ? 401 : name === "ForbiddenError" ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
