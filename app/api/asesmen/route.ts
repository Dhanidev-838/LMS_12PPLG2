// app/api/asesmen/route.ts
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

    const status = req.nextUrl.searchParams.get("status");

    // ---- cabang khusus SISWA ----
    if (session!.role === "SISWA") {
      const kelasSiswa = await db.kelasSiswa.findMany({
        where: { siswaId: session!.userId },
        select: { kelasId: true },
      });
      const kelasIds = kelasSiswa.map((k) => k.kelasId);
      const asesmenList = await db.asesmen.findMany({
        where: {
          status: "SELESAI",
          OR: [
            { kelasTujuan: { some: { kelasId: { in: kelasIds } } } },
            { siswaAccess: { some: { siswaId: session!.userId } } },
          ],
        },
        include: {
          mapel: true,
          kelasTujuan: {
            where: { kelasId: { in: kelasIds } },
            include: { kelas: { select: { id: true, judul: true } } },
          },
          submission: { where: { siswaId: session!.userId } },
          _count: { select: { soal: true } },
        },
        orderBy: { updatedAt: "desc" },
      });

      return NextResponse.json({
        data: asesmenList.map((asesmen) => {
          const { submission, accessToken, ...safeAsesmen } = asesmen;
          void accessToken;
          return {
            ...safeAsesmen,
            statusSubmission: submission[0]?.status === "SUDAH" ? "SUDAH" : submission[0] ? "SEDANG" : "BELUM",
          };
        }),
      });
    }

    // ---- logic GURU/admin ORIGINAL, gak diubah ----
    const asesmenList = await db.asesmen.findMany({
      where: {
        guruId: session!.role === "GURU" ? session!.userId : undefined,
        status: status === "PROSES" || status === "SELESAI" ? status : undefined,
      },
      include: {
        mapel: true,
        guru: { select: { id: true, nama: true } },
        kelasTujuan: { include: { kelas: { select: { id: true, judul: true } } } },
        _count: {
          select: {
            soal: true,
            submission: session!.role === "SUPER_ADMIN"
              ? true
              : { where: { siswa: { role: { not: "SUPER_ADMIN" } } } },
          },
        },
        submission: session!.role === "SUPER_ADMIN"
          ? { where: { siswaId: session!.userId }, select: { status: true } }
          : undefined,
      },
      orderBy: { updatedAt: "desc" },
    });

    const data = session!.role === "SUPER_ADMIN"
      ? asesmenList.map(({ submission, ...asesmen }) => ({
          ...asesmen,
          statusSubmission: submission[0]?.status === "SUDAH" ? "SUDAH" : submission[0] ? "SEDANG" : "BELUM",
        }))
      : asesmenList;
    const canSeeTokens = ["GURU", "SUPER_ADMIN"].includes(session!.role);
    return NextResponse.json({
      data: canSeeTokens ? data : data.map((asesmen) => {
        const { accessToken, ...safeAsesmen } = asesmen;
        void accessToken;
        return safeAsesmen;
      }),
    });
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
    const { judul, tipe, mapelId, durasiMenit, deskripsi, kelasIds = [] } = body;
    const deadlineResult = parseDeadlineFields(body);
    if ("error" in deadlineResult) return NextResponse.json({ error: deadlineResult.error }, { status: 400 });
    if (!("value" in deadlineResult) || (
      deadlineResult.value.deadlineAt === null
      && deadlineResult.value.deadlineDurationMinutes === null
    )) {
      return NextResponse.json({ error: "Deadline wajib untuk asesmen baru." }, { status: 400 });
    }
    if (deadlineResult.value.deadlineAt && deadlineResult.value.deadlineAt.getTime() <= Date.now()) {
      return NextResponse.json({ error: "Tanggal deadline harus berada di masa depan." }, { status: 400 });
    }

    if (!judul || !["KUIS", "UJIAN"].includes(tipe) || !Array.isArray(kelasIds)) {
      return NextResponse.json({ error: "Judul, tipe, dan kelas tujuan harus valid." }, { status: 400 });
    }
    if (durasiMenit !== undefined && durasiMenit !== null) {
      const minimumDurasi = tipe === "KUIS" ? 10 : 20;
      if (!Number.isInteger(durasiMenit) || durasiMenit < minimumDurasi) {
        return NextResponse.json({ error: `${tipe === "KUIS" ? "Kuis" : "Ujian Online"} minimal berdurasi ${minimumDurasi} menit.` }, { status: 400 });
      }
    }

    const asesmenBaru = await db.$transaction(async (tx) => {
      const asesmen = await tx.asesmen.create({
        data: {
          guruId: session!.userId,
          accessToken: generateAccessToken(),
          judul,
          tipe,
          mapelId: mapelId || null,
          durasiMenit: durasiMenit || null,
          deskripsi: deskripsi || null,
          status: "PROSES",
          publishedAt: null,
          deadlineAt: deadlineResult.value.deadlineAt,
          deadlineDurationMinutes: deadlineResult.value.deadlineDurationMinutes,
        },
      });
      if (kelasIds.length > 0) {
        await tx.asesmenKelas.createMany({
          data: kelasIds.map((kelasId: string) => ({ asesmenId: asesmen.id, kelasId })),
        });
      }
      return asesmen;
    });

    return NextResponse.json({ message: "Asesmen berhasil dibuat.", data: asesmenBaru }, { status: 201 });
  } catch (err: any) {
    const status = err.name === "UnauthorizedError" ? 401 : err.name === "ForbiddenError" ? 403 : 500;
    return NextResponse.json({ error: err.message ?? "Terjadi kesalahan." }, { status });
  }
}