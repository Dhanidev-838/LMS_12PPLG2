import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { requireRole, ADMIN_TIER } from "@/lib/rbac";
import { parseDeadlineFields } from "@/lib/deadline-server";
import { generateAccessToken } from "@/lib/access-token";

export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    requireRole(session, ["GURU", "SISWA", ...ADMIN_TIER]);
    const kelasId = req.nextUrl.searchParams.get("kelasId");

    if (session!.role === "GURU") {
      const tugasList = await db.tugas.findMany({
        where: { guruId: session!.userId, kelasTujuan: kelasId ? { some: { kelasId } } : undefined },
        include: {
          mapel: true,
          guru: { select: { id: true, nama: true, fotoProfil: true, role: true } },
          lampiran: true,
          kelasTujuan: { include: { kelas: { select: { id: true, judul: true } } } },
          _count: {
            select: { submission: { where: { siswa: { role: { not: "SUPER_ADMIN" } } } } },
          },
        },
        orderBy: { createdAt: "desc" },
      });
      return NextResponse.json({ data: tugasList });
    }

    if (session!.role === "SUPER_ADMIN") {
      const tugasList = await db.tugas.findMany({
        where: { kelasTujuan: kelasId ? { some: { kelasId } } : undefined },
        include: {
          mapel: true,
          guru: { select: { id: true, nama: true, fotoProfil: true, role: true } },
          lampiran: true,
          kelasTujuan: { include: { kelas: { select: { id: true, judul: true } } } },
          submission: { where: { siswaId: session!.userId }, select: { status: true } },
          _count: { select: { submission: true } },
        },
        orderBy: { createdAt: "desc" },
      });
      return NextResponse.json({
        data: tugasList.map(({ submission, ...tugas }) => ({
          ...tugas,
          statusSubmission: submission[0]?.status ?? "BELUM",
        })),
      });
    }

    if (session!.role === "SISWA") {
      const kelasSiswa = await db.kelasSiswa.findMany({ where: { siswaId: session!.userId }, select: { kelasId: true } });
      const kelasIds = kelasSiswa.map((kelas) => kelas.kelasId);
      const tugasList = await db.tugas.findMany({
        where: {
          AND: [
            {
              OR: [
                { kelasTujuan: { some: { kelasId: { in: kelasIds } } } },
                { publishedAt: { not: null }, siswaAccess: { some: { siswaId: session!.userId } } },
              ],
            },
          ],
        },
        include: {
          mapel: true,
          guru: { select: { id: true, nama: true, fotoProfil: true } },
          lampiran: true,
          kelasTujuan: {
            where: { kelasId: { in: kelasIds } },
            include: { kelas: { select: { id: true, judul: true } } },
          },
          submission: { where: { siswaId: session!.userId } },
          _count: { select: { submission: true } },
        },
        orderBy: { createdAt: "desc" },
      });

      return NextResponse.json({
        data: tugasList.map((tugas) => {
          const { submission, accessToken, ...safeTugas } = tugas;
          void accessToken;
          return {
            ...safeTugas,
            statusSubmission: submission[0]?.status ?? "BELUM",
          };
        }),
      });
    }

    return NextResponse.json({ data: [] });
  } catch (err: any) {
    const status = err.name === "UnauthorizedError" ? 401 : err.name === "ForbiddenError" ? 403 : 500;
    return NextResponse.json({ error: err.message ?? "Terjadi kesalahan." }, { status });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    requireRole(session, ["GURU", "SUPER_ADMIN"]);
    const body = await req.json();
    const { judul, isi, mapelId, kelasIds, lampiran } = body;
    const deadlineResult = parseDeadlineFields(body);
    if ("error" in deadlineResult) return NextResponse.json({ error: deadlineResult.error }, { status: 400 });
    const deadline = "value" in deadlineResult ? deadlineResult.value : { deadlineAt: null, deadlineDurationMinutes: null };
    const hasKelas = Array.isArray(kelasIds) && kelasIds.length > 0;
    const publishedAt = hasKelas ? new Date() : null;
    const deadlineAt = deadline.deadlineDurationMinutes !== null && publishedAt
      ? new Date(publishedAt.getTime() + deadline.deadlineDurationMinutes * 60_000)
      : deadline.deadlineAt;
    const tugasBaru = await db.$transaction(async (tx) => {
      const tugas = await tx.tugas.create({
        data: {
          guruId: session!.userId,
          accessToken: generateAccessToken(),
          judul: String(judul ?? "").trim() || "Tugas tanpa judul",
          isi: isi || null,
          mapelId: mapelId || null,
          publishedAt,
          deadlineAt,
          deadlineDurationMinutes: deadline.deadlineDurationMinutes,
          lampiran: Array.isArray(lampiran) && lampiran.length > 0
            ? { create: lampiran.map((item: { tipe: string; url: string; judul?: string; thumbnail?: string }) => ({ tipe: item.tipe, url: item.url, judul: item.judul || null, thumbnail: item.thumbnail || null })) }
            : undefined,
        },
      });
      if (Array.isArray(kelasIds) && kelasIds.length > 0) {
        await tx.tugasKelas.createMany({ data: kelasIds.map((kelasId: string) => ({ tugasId: tugas.id, kelasId })) });
      }
      return tugas;
    });
    return NextResponse.json({ message: "Tugas berhasil dibuat.", data: tugasBaru }, { status: 201 });
  } catch (err: any) {
    const status = err.name === "UnauthorizedError" ? 401 : err.name === "ForbiddenError" ? 403 : 500;
    return NextResponse.json({ error: err.message ?? "Terjadi kesalahan." }, { status });
  }
}