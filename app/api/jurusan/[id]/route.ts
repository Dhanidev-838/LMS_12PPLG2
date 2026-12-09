import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { requireRole } from "@/lib/rbac";

type Params = { params: Promise<{ id: string }> };

function errorResponse(err: unknown) {
  const name = err instanceof Error ? err.name : "";
  const message = err instanceof Error ? err.message : "Terjadi kesalahan.";
  const status = name === "UnauthorizedError" ? 401 : name === "ForbiddenError" ? 403 : 500;
  return NextResponse.json({ error: message }, { status });
}

export async function PATCH(req: NextRequest, { params }: Params) {
  try {
    requireRole(await getSession(), ["SUPER_ADMIN"]);
    const { id } = await params;
    const body: unknown = await req.json();
    const nama = body && typeof body === "object" && "nama" in body && typeof body.nama === "string"
      ? body.nama.replace(/\s+/g, " ").trim()
      : "";
    if (nama.length < 2 || nama.length > 100) {
      return NextResponse.json({ error: "Nama jurusan harus 2–100 karakter." }, { status: 400 });
    }
    const existing = await db.jurusan.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: "Jurusan tidak ditemukan." }, { status: 404 });
    const duplicate = await db.jurusan.findUnique({ where: { nama } });
    if (duplicate && duplicate.id !== id) return NextResponse.json({ error: "Jurusan sudah terdaftar." }, { status: 409 });

    const data = await db.$transaction(async (tx) => {
      const updated = await tx.jurusan.update({
        where: { id },
        data: { nama },
        include: { _count: { select: { kelasReferensi: true } } },
      });
      const references = await tx.kelasReferensi.findMany({
        where: { jurusanId: id },
        select: { id: true, tingkat: true, rombel: true, label: true },
      });
      for (const reference of references) {
        if (reference.tingkat === null || !reference.rombel) continue;
        const label = [reference.tingkat, nama, reference.rombel].join(" ");
        await tx.kelasReferensi.update({ where: { id: reference.id }, data: { label } });
        await tx.kelas.updateMany({ where: { kelasReferensiId: reference.id }, data: { judul: label } });
      }
      return updated;
    });
    return NextResponse.json({ data });
  } catch (err: unknown) {
    if (err instanceof Error && "code" in err && err.code === "P2002") {
      return NextResponse.json({ error: "Jurusan atau nama kelas rombel hasil perubahannya sudah terdaftar." }, { status: 409 });
    }
    return errorResponse(err);
  }
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  try {
    requireRole(await getSession(), ["SUPER_ADMIN"]);
    const { id } = await params;
    const jurusan = await db.jurusan.findUnique({
      where: { id },
      include: { _count: { select: { kelasReferensi: true } } },
    });
    if (!jurusan) return NextResponse.json({ error: "Jurusan tidak ditemukan." }, { status: 404 });
    if (jurusan._count.kelasReferensi > 0) {
      return NextResponse.json({ error: "Jurusan yang sudah memiliki kelas rombel tidak dapat dihapus." }, { status: 409 });
    }
    await db.jurusan.delete({ where: { id } });
    return NextResponse.json({ message: "Jurusan berhasil dihapus." });
  } catch (err: unknown) {
    return errorResponse(err);
  }
}
