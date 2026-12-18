import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { requireRole, ADMIN_TIER } from "@/lib/rbac";
import { generateAccessToken } from "@/lib/access-token";

// GET /api/materi -> daftar materi yang boleh dilihat oleh role yang login
export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    requireRole(session, ["GURU", "SISWA", ...ADMIN_TIER]);

    const kelasId = req.nextUrl.searchParams.get("kelasId");
    let kelasSiswaIds: string[] = [];

    if (!kelasId && ADMIN_TIER.includes(session!.role) && session!.role !== "SUPER_ADMIN") {
      requireRole(session, ["GURU"]);
    }

    if (session!.role === "SISWA") {
      const keanggotaan = await db.kelasSiswa.findMany({
        where: { siswaId: session!.userId },
        select: { kelasId: true },
      });
      kelasSiswaIds = keanggotaan.map((item) => item.kelasId);

      if (kelasId && !kelasSiswaIds.includes(kelasId)) {
        return NextResponse.json({ error: "Anda bukan anggota kelas ini." }, { status: 403 });
      }
    }

    const kelasTerlihatIds = session!.role === "SISWA"
      ? kelasId ? [kelasId] : kelasSiswaIds
      : kelasId ? [kelasId] : undefined;
    const filterKelas = kelasTerlihatIds ? { kelasId: { in: kelasTerlihatIds } } : undefined;
    const where = session!.role === "GURU"
      ? {
          guruId: session!.userId,
          ...(kelasId ? { kelasTujuan: { some: { kelasId } } } : {}),
        }
      : kelasTerlihatIds
        ? kelasId
          ? { kelasTujuan: { some: { kelasId: { in: kelasTerlihatIds } } } }
          : {
              AND: [
                { kelasTujuan: { some: {} } },
                {
                  OR: [
                    { kelasTujuan: { some: { kelasId: { in: kelasTerlihatIds } } } },
                    { siswaAccess: { some: { siswaId: session!.userId } } },
                  ],
                },
              ],
            }
        : {};

    const materiList = await db.materi.findMany({
      where,
      include: {
        guru: { select: { id: true, nama: true } },
        mapel: { select: { id: true, nama: true } },
        kelasTujuan: {
          where: filterKelas,
          include: { kelas: { select: { id: true, judul: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    const data = materiList.map((materi) => {
      const canSeeToken = session!.role === "SUPER_ADMIN"
        || (session!.role === "GURU" && materi.guruId === session!.userId);
      if (canSeeToken) return materi;
      const { accessToken, ...safeMateri } = materi;
      void accessToken;
      return safeMateri;
    });
    return NextResponse.json({ data });
  } catch (err: unknown) {
    const errorName = err instanceof Error ? err.name : "";
    const errorMessage = err instanceof Error ? err.message : "Terjadi kesalahan.";
    const status = errorName === "UnauthorizedError" ? 401 : errorName === "ForbiddenError" ? 403 : 500;
    return NextResponse.json({ error: errorMessage }, { status });
  }
}

// POST /api/materi -> buat materi baru
// body: { judul, tipe: PDF|LINK, url, deskripsi?, kelasIds: string[] }
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    requireRole(session, ["GURU", "SUPER_ADMIN"]);

    const body = await req.json();
    const { judul, tipe, url, deskripsi, kelasIds, mapelId } = body;

    if (!judul || !tipe || !url || (kelasIds !== undefined && !Array.isArray(kelasIds))) {
      return NextResponse.json(
        { error: "Judul, tipe, dan url wajib diisi." },
        { status: 400 }
      );
    }
    if (!["PDF", "FILE", "IMAGE", "LINK"].includes(tipe)) {
      return NextResponse.json({ error: "Tipe materi tidak valid." }, { status: 400 });
    }
    if (mapelId && !(await db.mapel.findUnique({ where: { id: mapelId } }))) {
      return NextResponse.json({ error: "Mapel tidak ditemukan." }, { status: 400 });
    }

    const selectedKelasIds = Array.isArray(kelasIds)
      ? [...new Set(kelasIds.filter((id): id is string => typeof id === "string" && id.length > 0))]
      : [];
    if (selectedKelasIds.length > 0) {
      const validKelas = await db.kelas.findMany({
        where: {
          id: { in: selectedKelasIds },
          ...(session!.role === "GURU" ? { guruMapel: { some: { guruId: session!.userId } } } : {}),
        },
        select: { id: true },
      });
      if (validKelas.length !== selectedKelasIds.length) {
        return NextResponse.json({ error: "Salah satu kelas tujuan tidak valid atau tidak dapat diakses." }, { status: 400 });
      }
    }

    const materiBaru = await db.$transaction(async (tx) => {
      const materi = await tx.materi.create({
        data: {
          guruId: session!.userId,
          accessToken: generateAccessToken(),
          judul,
          tipe,
          url,
          deskripsi: deskripsi || null,
          mapelId: mapelId || null,
        },
      });

      if (selectedKelasIds.length > 0) {
        await tx.materiKelas.createMany({
          data: selectedKelasIds.map((kelasId) => ({ materiId: materi.id, kelasId })),
        });
      }

      return materi;
    });

    return NextResponse.json({ message: "Materi berhasil ditambahkan.", data: materiBaru }, { status: 201 });
  } catch (err: unknown) {
    const errorName = err instanceof Error ? err.name : "";
    const errorMessage = err instanceof Error ? err.message : "Terjadi kesalahan.";
    const status = errorName === "UnauthorizedError" ? 401 : errorName === "ForbiddenError" ? 403 : 500;
    return NextResponse.json({ error: errorMessage }, { status });
  }
}
