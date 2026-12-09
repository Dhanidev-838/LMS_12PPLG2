import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { requireRole, FULL_CRUD_ADMIN } from "@/lib/rbac";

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

export async function GET() {
  try {
    const session = await getSession();
    requireRole(session, FULL_CRUD_ADMIN);

    const list = await db.kelasReferensi.findMany({
      include: {
        jurusan: true,
        kelas: { select: { id: true } },
        _count: { select: { siswa: true } },
      },
      orderBy: [{ tingkat: "asc" }, { label: "asc" }],
    });

    return NextResponse.json({ data: list });
  } catch (err: unknown) {
    return errorResponse(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    requireRole(await getSession(), ["SUPER_ADMIN"]);
    const body: unknown = await req.json();
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Data kelas rombel tidak valid." }, { status: 400 });
    }

    const { jenjang, tingkat, jurusanId, rombel } = body as {
      jenjang?: unknown;
      tingkat?: unknown;
      jurusanId?: unknown;
      rombel?: unknown;
    };
    const normalizedJenjang = typeof jenjang === "string" ? jenjang.trim().toUpperCase() : "";
    const normalizedRombel = typeof rombel === "string" ? rombel.trim().replace(/\s+/g, " ") : "";
    if (!JENJANG_VALID.includes(normalizedJenjang)) {
      return NextResponse.json({ error: "Jenjang harus SMP, SMA, atau SMK." }, { status: 400 });
    }
    if (!Number.isInteger(tingkat) || Number(tingkat) < 1 || Number(tingkat) > 12) {
      return NextResponse.json({ error: "Tingkat kelas harus berupa angka 1 sampai 12." }, { status: 400 });
    }
    if (!normalizedRombel || normalizedRombel.length > 40) {
      return NextResponse.json({ error: "Rombel wajib diisi dan maksimal 40 karakter." }, { status: 400 });
    }
    if (jurusanId !== undefined && jurusanId !== null && typeof jurusanId !== "string") {
      return NextResponse.json({ error: "Jurusan tidak valid." }, { status: 400 });
    }

    const jurusan = typeof jurusanId === "string" && jurusanId
      ? await db.jurusan.findUnique({ where: { id: jurusanId } })
      : null;
    if (typeof jurusanId === "string" && jurusanId && !jurusan) {
      return NextResponse.json({ error: "Jurusan tidak ditemukan." }, { status: 404 });
    }

    const label = buildLabel(normalizedJenjang, Number(tingkat), jurusan?.nama ?? null, normalizedRombel);
    if (await db.kelasReferensi.findUnique({ where: { label } })) {
      return NextResponse.json({ error: `Kelas rombel ${label} sudah terdaftar.` }, { status: 409 });
    }

    const data = await db.kelasReferensi.create({
      data: {
        label,
        jenjang: normalizedJenjang,
        tingkat: Number(tingkat),
        rombel: normalizedRombel,
        jurusanId: jurusan?.id ?? null,
      },
      include: { jurusan: true, kelas: { select: { id: true } }, _count: { select: { siswa: true } } },
    });
    return NextResponse.json({ data }, { status: 201 });
  } catch (err: unknown) {
    if (err instanceof Error && "code" in err && err.code === "P2002") {
      return NextResponse.json({ error: "Kelas rombel tersebut sudah terdaftar." }, { status: 409 });
    }
    return errorResponse(err);
  }
}