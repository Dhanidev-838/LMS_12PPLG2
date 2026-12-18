import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { ADMIN_TIER, requireRole } from "@/lib/rbac";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  try {
    const session = await getSession();
    requireRole(session, ["GURU", "SISWA", ...ADMIN_TIER]);
    const { id } = await params;
    const page = Math.max(1, Number(request.nextUrl.searchParams.get("page") ?? "1") || 1);
    const limit = Math.min(20, Math.max(1, Number(request.nextUrl.searchParams.get("limit") ?? "20") || 20));

    const tugas = await db.tugas.findUnique({
      where: { id },
      select: {
        guruId: true,
        kelasTujuan: { select: { kelasId: true } },
        publishedAt: true,
      },
    });
    if (!tugas) return NextResponse.json({ error: "Tugas tidak ditemukan." }, { status: 404 });

    if (session!.role === "GURU" && tugas.guruId !== session!.userId) {
      return NextResponse.json({ error: "Bukan tugas milik anda." }, { status: 403 });
    }

    if (session!.role === "SISWA") {
      const kelasIds = tugas.kelasTujuan.map((target) => target.kelasId);
      const [isMember, hasAccess] = await Promise.all([
        db.kelasSiswa.findFirst({
          where: { siswaId: session!.userId, kelasId: { in: kelasIds } },
          select: { id: true },
        }),
        db.siswaTugasAccess.findUnique({
          where: { siswaId_tugasId: { siswaId: session!.userId, tugasId: id } },
          select: { id: true },
        }),
      ]);
      if (!isMember && (!hasAccess || !tugas.publishedAt)) {
        return NextResponse.json({ error: "Anda tidak memiliki akses ke tugas ini." }, { status: 403 });
      }
    }

    const where =
      session!.role === "SISWA"
        ? { tugasId: id, siswaId: session!.userId }
        : session!.role === "SUPER_ADMIN"
          ? { tugasId: id }
          : { tugasId: id, siswa: { role: { not: "SUPER_ADMIN" as const } } };

    const [submissions, total] = await Promise.all([
      db.tugasSubmission.findMany({
        where,
        include: {
          siswa: {
            select: {
              id: true,
              nama: true,
              fotoProfil: true,
              kelasReferensi: { select: { label: true } },
            },
          },
          lampiran: true,
        },
        orderBy: { submittedAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      db.tugasSubmission.count({ where }),
    ]);

    return NextResponse.json({
      data: submissions,
      pagination: {
        page,
        limit,
        total,
        hasMore: page * limit < total,
      },
    });
  } catch (error: unknown) {
    const name = error instanceof Error ? error.name : "";
    const message = error instanceof Error ? error.message : "Terjadi kesalahan.";
    const status = name === "UnauthorizedError" ? 401 : name === "ForbiddenError" ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
