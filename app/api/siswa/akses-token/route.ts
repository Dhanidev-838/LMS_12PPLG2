import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { requireRole } from "@/lib/rbac";

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    requireRole(session, ["SISWA"]);

    const body: unknown = await req.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Token tidak valid." }, { status: 400 });
    }
    const { type, token: rawToken } = body as Record<string, unknown>;
    const token = typeof rawToken === "string" ? rawToken.trim().toUpperCase() : "";
    if (
      (type !== "MATERI" && type !== "TUGAS" && type !== "ASESMEN")
      || !/^[A-Z0-9_-]{12,32}$/.test(token)
    ) {
      return NextResponse.json({ error: "Token tidak valid." }, { status: 400 });
    }

    if (type === "MATERI") {
      const materi = await db.materi.findUnique({
        where: { accessToken: token },
        select: { id: true, judul: true, kelasTujuan: { select: { id: true } } },
      });
      if (!materi || materi.kelasTujuan.length === 0) {
        return NextResponse.json({ error: "Materi tidak ditemukan atau belum dipublikasikan." }, { status: 404 });
      }
      await db.siswaMateriAccess.upsert({
        where: { siswaId_materiId: { siswaId: session!.userId, materiId: materi.id } },
        create: { siswaId: session!.userId, materiId: materi.id },
        update: {},
      });
      return NextResponse.json({ message: "Materi berhasil dibuka.", data: { id: materi.id, judul: materi.judul } });
    }

    if (type === "TUGAS") {
      const tugas = await db.tugas.findUnique({
        where: { accessToken: token },
        select: { id: true, judul: true, publishedAt: true },
      });
      if (!tugas || !tugas.publishedAt) {
        return NextResponse.json({ error: "Tugas tidak ditemukan atau belum dipublikasikan." }, { status: 404 });
      }
      await db.siswaTugasAccess.upsert({
        where: { siswaId_tugasId: { siswaId: session!.userId, tugasId: tugas.id } },
        create: { siswaId: session!.userId, tugasId: tugas.id },
        update: {},
      });
      return NextResponse.json({ message: "Tugas berhasil dibuka.", data: { id: tugas.id, judul: tugas.judul } });
    }

    const asesmen = await db.asesmen.findUnique({
      where: { accessToken: token },
      select: { id: true, judul: true, status: true },
    });
    if (!asesmen || asesmen.status !== "SELESAI") {
      return NextResponse.json({ error: "Asesmen tidak ditemukan atau belum dipublikasikan." }, { status: 404 });
    }
    await db.siswaAsesmenAccess.upsert({
      where: { siswaId_asesmenId: { siswaId: session!.userId, asesmenId: asesmen.id } },
      create: { siswaId: session!.userId, asesmenId: asesmen.id },
      update: {},
    });
    return NextResponse.json({ message: "Asesmen berhasil dibuka.", data: { id: asesmen.id, judul: asesmen.judul } });
  } catch (err: unknown) {
    const errorName = err instanceof Error ? err.name : "";
    const errorMessage = err instanceof Error ? err.message : "Terjadi kesalahan.";
    const status = errorName === "UnauthorizedError" ? 401 : errorName === "ForbiddenError" ? 403 : 500;
    return NextResponse.json({ error: errorMessage }, { status });
  }
}
