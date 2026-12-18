import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { requireRole } from "@/lib/rbac";

type Params = { params: Promise<{ id: string; submissionId: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const session = await getSession();
    requireRole(session, ["GURU"]);
    const { id, submissionId } = await params;
    const body: unknown = await request.json();
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Penilaian tidak valid." }, { status: 400 });
    }
    const { nilai, feedback } = body as { nilai?: unknown; feedback?: unknown };
    if (typeof nilai !== "number" || !Number.isFinite(nilai) || nilai < 0 || nilai > 100) {
      return NextResponse.json({ error: "Nilai harus berupa angka 0 sampai 100." }, { status: 400 });
    }
    if (feedback !== undefined && (typeof feedback !== "string" || feedback.length > 1000)) {
      return NextResponse.json({ error: "Feedback maksimal 1000 karakter." }, { status: 400 });
    }

    const tugas = await db.tugas.findUnique({
      where: { id },
      select: { guruId: true },
    });
    if (!tugas) return NextResponse.json({ error: "Tugas tidak ditemukan." }, { status: 404 });
    if (tugas.guruId !== session!.userId) {
      return NextResponse.json({ error: "Bukan tugas milik anda." }, { status: 403 });
    }

    const submission = await db.tugasSubmission.findFirst({
      where: { id: submissionId, tugasId: id },
      select: { id: true },
    });
    if (!submission) return NextResponse.json({ error: "Jawaban siswa tidak ditemukan." }, { status: 404 });

    const updated = await db.tugasSubmission.update({
      where: { id: submissionId },
      data: {
        nilai,
        feedback: feedback === undefined ? undefined : feedback.trim() || null,
        status: "DINILAI",
        dinilaiAt: new Date(),
        dinilaiById: session!.userId,
      },
      include: {
        siswa: { select: { id: true, nama: true } },
        lampiran: true,
      },
    });
    return NextResponse.json({ message: "Penilaian berhasil disimpan.", data: updated });
  } catch (error: unknown) {
    const name = error instanceof Error ? error.name : "";
    const message = error instanceof Error ? error.message : "Terjadi kesalahan.";
    const status = name === "UnauthorizedError" ? 401 : name === "ForbiddenError" ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
