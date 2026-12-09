import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { requireRole } from "@/lib/rbac";

type Params = { params: Promise<{ id: string }> };
const JENJANG_VALID = ["SMP", "SMA", "SMK"];

function errorResponse(err: unknown) {
  const name = err instanceof Error ? err.name : "";
  const message = err instanceof Error ? err.message : "Terjadi kesalahan.";
  const status = name === "UnauthorizedError" ? 401 : name === "ForbiddenError" ? 403 : 500;
  return NextResponse.json({ error: message }, { status });
}

function buildLabel(jenjang: string, tingkat: number, jurusanNama: string | null, rombel: string) {
  return jurusanNama
    ? [tingkat, jurusanNama, rombel].join(" ")
    : [jenjang, tingkat, rombel].join(" ");
}

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    requireRole(await getSession(), ["SUPER_ADMIN"]);
    const { id } = await params;
    const existing = await db.kelasReferensi.findUnique({ where: { id }, include: { jurusan: true } });
    if (!existing) return NextResponse.json({ error: "Kelas rombel tidak ditemukan." }, { status: 404 });

    const body: unknown = await req.json();
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Data kelas rombel tidak valid." }, { status: 400 });
    }
    const input = body as { jenjang?: unknown; tingkat?: unknown; jurusanId?: unknown; rombel?: unknown };
    if (input.jurusanId !== undefined && input.jurusanId !== null && typeof input.jurusanId !== "string") {
      return NextResponse.json({ error: "Jurusan tidak valid." }, { status: 400 });
    }
    const jenjang = input.jenjang === undefined
      ? existing.jenjang
      : typeof input.jenjang === "string" ? input.jenjang.trim().toUpperCase() : "";
    const tingkat = input.tingkat === undefined ? existing.tingkat : input.tingkat;
    const rombel = input.rombel === undefined
      ? existing.rombel
      : typeof input.rombel === "string" ? input.rombel.trim().replace(/\s+/g, " ") : "";
    const jurusanId = input.jurusanId === undefined
      ? existing.jurusanId
      : typeof input.jurusanId === "string" && input.jurusanId ? input.jurusanId : null;

    if (!JENJANG_VALID.includes(jenjang)) {
      return NextResponse.json({ error: "Jenjang harus SMP, SMA, atau SMK." }, { status: 400 });
    }
    if (!Number.isInteger(tingkat) || Number(tingkat) < 1 || Number(tingkat) > 12) {
      return NextResponse.json({ error: "Tingkat kelas harus berupa angka 1 sampai 12." }, { status: 400 });
    }
    if (typeof rombel !== "string" || !rombel || rombel.length > 40) {
      return NextResponse.json({ error: "Rombel wajib diisi dan maksimal 40 karakter." }, { status: 400 });
    }

    const jurusan = jurusanId ? await db.jurusan.findUnique({ where: { id: jurusanId } }) : null;
    if (jurusanId && !jurusan) {
      return NextResponse.json({ error: "Jurusan tidak ditemukan." }, { status: 404 });
    }
    const label = buildLabel(jenjang, Number(tingkat), jurusan?.nama ?? null, rombel);
    const duplicate = await db.kelasReferensi.findUnique({ where: { label } });
    if (duplicate && duplicate.id !== id) {
      return NextResponse.json({ error: `Kelas rombel ${label} sudah terdaftar.` }, { status: 409 });
    }

    const data = await db.$transaction(async (tx) => {
      const updated = await tx.kelasReferensi.update({
        where: { id },
        data: { label, jenjang, tingkat: Number(tingkat), rombel, jurusanId: jurusan?.id ?? null },
        include: { jurusan: true, kelas: { select: { id: true } }, _count: { select: { siswa: true } } },
      });
      await tx.kelas.updateMany({
        where: { kelasReferensiId: id },
        data: { judul: label },
      });
      return updated;
    });
    return NextResponse.json({ data });
  } catch (err: unknown) {
    if (err instanceof Error && "code" in err && err.code === "P2002") {
      return NextResponse.json({ error: "Kelas rombel tersebut sudah terdaftar." }, { status: 409 });
    }
    return errorResponse(err);
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    requireRole(await getSession(), ["SUPER_ADMIN"]);
    const { id } = await params;
    const referensi = await db.kelasReferensi.findUnique({
      where: { id },
      include: { _count: { select: { siswa: true } }, kelas: { select: { id: true } } },
    });
    if (!referensi) return NextResponse.json({ error: "Kelas rombel tidak ditemukan." }, { status: 404 });
    if (referensi._count.siswa > 0 || referensi.kelas) {
      return NextResponse.json({ error: "Rombel yang sudah dipakai akun siswa atau kelas tidak dapat dihapus." }, { status: 409 });
    }

    await db.kelasReferensi.delete({ where: { id } });
    return NextResponse.json({ message: "Kelas rombel berhasil dihapus." });
  } catch (err: unknown) {
    return errorResponse(err);
  }
}
