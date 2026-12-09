import { NextRequest, NextResponse } from "next/server";
import { del } from "@vercel/blob";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { requireRole, FULL_CRUD_ADMIN, ForbiddenError, UnauthorizedError } from "@/lib/rbac";

type CleanupResource = "kelas" | "asesmen" | "materi" | "tugas";

function errorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : "Terjadi kesalahan.";
  const status = error instanceof UnauthorizedError ? 401 : error instanceof ForbiddenError ? 403 : 500;
  return NextResponse.json({ error: message }, { status });
}

function getResource(value: unknown): CleanupResource | null {
  return value === "kelas" || value === "asesmen" || value === "materi" || value === "tugas"
    ? value
    : null;
}

function contentWhere(role: string, userId: string) {
  return role === "GURU" ? { guruId: userId } : {};
}

function addFileUrls(target: Set<string>, ...values: (string | null | undefined)[]) {
  for (const value of values) {
    if (value) target.add(value);
  }
}

function getLocalUploadPath(url: string) {
  if (!url.startsWith("/uploads/")) return null;

  const uploadRoot = path.resolve(process.cwd(), "public", "uploads");
  const filePath = path.resolve(process.cwd(), "public", url.slice(1));
  const relativePath = path.relative(uploadRoot, filePath);
  if (!relativePath || relativePath.startsWith("..") || path.isAbsolute(relativePath)) return null;
  return filePath;
}

function isVercelBlobUrl(value: string) {
  try {
    return new URL(value).hostname.endsWith(".public.blob.vercel-storage.com");
  } catch {
    return false;
  }
}

async function deleteStoredFiles(urls: string[]) {
  const blobUrls = urls.filter(isVercelBlobUrl);
  const localPaths = urls.map(getLocalUploadPath).filter((value): value is string => value !== null);
  let failures = 0;

  if (blobUrls.length > 0) {
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      failures += blobUrls.length;
    } else {
      try {
        await del(blobUrls);
      } catch (error) {
        console.error("Gagal menghapus file Vercel Blob setelah penghapusan data:", error);
        failures += blobUrls.length;
      }
    }
  }

  const localResults = await Promise.all(localPaths.map(async (filePath) => {
    try {
      await unlink(filePath);
      return true;
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") return true;
      console.error("Gagal menghapus file upload lokal:", error);
      return false;
    }
  }));
  failures += localResults.filter((success) => !success).length;
  return failures;
}

export async function GET() {
  try {
    const session = requireRole(await getSession(), ["GURU", ...FULL_CRUD_ADMIN]);
    const where = contentWhere(session.role, session.userId);
    const canDeleteContent = session.role === "GURU";

    const [kelas, asesmen, materi, tugas] = await Promise.all([
      session.role === "GURU" ? Promise.resolve(null) : db.kelas.count(),
      canDeleteContent ? db.asesmen.count({ where }) : Promise.resolve(null),
      canDeleteContent ? db.materi.count({ where }) : Promise.resolve(null),
      canDeleteContent ? db.tugas.count({ where }) : Promise.resolve(null),
    ]);

    return NextResponse.json({
      data: { kelas, asesmen, materi, tugas },
      scope: session.role === "GURU" ? "OWN_CONTENT" : "ALL_CONTENT",
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error: unknown) {
    return errorResponse(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = requireRole(await getSession(), ["GURU", ...FULL_CRUD_ADMIN]);
    const body: unknown = await req.json();
    const resource = body && typeof body === "object"
      ? getResource((body as { resource?: unknown }).resource)
      : null;
    const confirmation = body && typeof body === "object"
      ? (body as { confirmation?: unknown }).confirmation
      : null;

    if (!resource) {
      return NextResponse.json({ error: "Jenis data yang dipilih tidak valid." }, { status: 400 });
    }
    if (resource === "kelas" && session.role === "GURU") {
      return NextResponse.json({ error: "Guru tidak memiliki izin untuk menghapus kelas." }, { status: 403 });
    }
    if (resource !== "kelas" && session.role !== "GURU") {
      return NextResponse.json({ error: "Admin dan Super Admin hanya dapat menghapus kelas secara massal." }, { status: 403 });
    }
    if (confirmation !== `HAPUS ${resource.toUpperCase()}`) {
      return NextResponse.json({ error: "Konfirmasi penghapusan tidak cocok." }, { status: 400 });
    }

    const where = contentWhere(session.role, session.userId);
    const deletion = await db.$transaction(async (tx) => {
      const fileUrls = new Set<string>();
      if (resource === "kelas") {
        const kelas = await tx.kelas.findMany({ select: { id: true } });
        const kelasIds = kelas.map(({ id }) => id);
        if (kelasIds.length === 0) return { deleted: 0, fileUrls: [] as string[] };

        const attachments = await tx.lampiran.findMany({
          where: { pengumuman: { kelasId: { in: kelasIds } } },
          select: { url: true, thumbnail: true },
        });
        for (const attachment of attachments) addFileUrls(fileUrls, attachment.url, attachment.thumbnail);
        await tx.lampiran.deleteMany({ where: { pengumuman: { kelasId: { in: kelasIds } } } });
        await tx.pengumuman.deleteMany({ where: { kelasId: { in: kelasIds } } });
        await tx.materiKelas.deleteMany({ where: { kelasId: { in: kelasIds } } });
        await tx.asesmenKelas.deleteMany({ where: { kelasId: { in: kelasIds } } });
        await tx.tugasKelas.deleteMany({ where: { kelasId: { in: kelasIds } } });
        await tx.kelasGuruMapel.deleteMany({ where: { kelasId: { in: kelasIds } } });
        await tx.kelasSiswa.deleteMany({ where: { kelasId: { in: kelasIds } } });
        const result = await tx.kelas.deleteMany({ where: { id: { in: kelasIds } } });
        return { deleted: result.count, fileUrls: [...fileUrls] };
      }

      if (resource === "materi") {
        const records = await tx.materi.findMany({ where, select: { id: true, url: true } });
        const ids = records.map(({ id }) => id);
        if (ids.length === 0) return { deleted: 0, fileUrls: [] as string[] };
        for (const record of records) addFileUrls(fileUrls, record.url);

        await tx.materiKelas.deleteMany({ where: { materiId: { in: ids } } });
        await tx.siswaMateriAccess.deleteMany({ where: { materiId: { in: ids } } });
        const result = await tx.materi.deleteMany({ where: { id: { in: ids } } });
        return { deleted: result.count, fileUrls: [...fileUrls] };
      }

      if (resource === "tugas") {
        const records = await tx.tugas.findMany({ where, select: { id: true } });
        const ids = records.map(({ id }) => id);
        if (ids.length === 0) return { deleted: 0, fileUrls: [] as string[] };

        const submissions = await tx.tugasSubmission.findMany({
          where: { tugasId: { in: ids } },
          select: { id: true },
        });
        const submissionIds = submissions.map(({ id }) => id);
        const [attachments, submissionAttachments] = await Promise.all([
          tx.lampiranTugas.findMany({
            where: { tugasId: { in: ids } },
            select: { url: true, thumbnail: true },
          }),
          submissionIds.length
            ? tx.lampiranTugasSubmission.findMany({
                where: { submissionId: { in: submissionIds } },
                select: { url: true, thumbnail: true },
              })
            : Promise.resolve([]),
        ]);
        for (const attachment of [...attachments, ...submissionAttachments]) {
          addFileUrls(fileUrls, attachment.url, attachment.thumbnail);
        }
        if (submissionIds.length > 0) {
          await tx.lampiranTugasSubmission.deleteMany({ where: { submissionId: { in: submissionIds } } });
        }
        await tx.tugasSubmission.deleteMany({ where: { tugasId: { in: ids } } });
        await tx.lampiranTugas.deleteMany({ where: { tugasId: { in: ids } } });
        await tx.tugasKelas.deleteMany({ where: { tugasId: { in: ids } } });
        await tx.siswaTugasAccess.deleteMany({ where: { tugasId: { in: ids } } });
        const result = await tx.tugas.deleteMany({ where: { id: { in: ids } } });
        return { deleted: result.count, fileUrls: [...fileUrls] };
      }

      const records = await tx.asesmen.findMany({ where, select: { id: true } });
      const ids = records.map(({ id }) => id);
      if (ids.length === 0) return { deleted: 0, fileUrls: [] as string[] };

      const questions = await tx.soal.findMany({
        where: { asesmenId: { in: ids } },
        select: { id: true, gambar: true },
      });
      const questionIds = questions.map(({ id }) => id);
      for (const question of questions) addFileUrls(fileUrls, question.gambar);
      const submissions = await tx.submission.findMany({
        where: { asesmenId: { in: ids } },
        select: { id: true },
      });
      const submissionIds = submissions.map(({ id }) => id);
      const answers = submissionIds.length
        ? await tx.jawabanSiswa.findMany({
            where: { submissionId: { in: submissionIds } },
            select: { id: true },
          })
        : [];
      const answerIds = answers.map(({ id }) => id);

      if (answerIds.length > 0 || questionIds.length > 0) {
        await tx.jawabanOpsi.deleteMany({
          where: {
            OR: [
              ...(answerIds.length > 0 ? [{ jawabanSiswaId: { in: answerIds } }] : []),
              ...(questionIds.length > 0 ? [{ opsiJawaban: { soalId: { in: questionIds } } }] : []),
            ],
          },
        });
      }
      if (answerIds.length > 0) {
        await tx.jawabanSiswa.deleteMany({ where: { id: { in: answerIds } } });
      }
      await tx.opsiJawaban.deleteMany({ where: { soalId: { in: questionIds } } });
      await tx.soal.deleteMany({ where: { id: { in: questionIds } } });
      await tx.submission.deleteMany({ where: { id: { in: submissionIds } } });
      await tx.asesmenKelas.deleteMany({ where: { asesmenId: { in: ids } } });
      await tx.siswaAsesmenAccess.deleteMany({ where: { asesmenId: { in: ids } } });
      const result = await tx.asesmen.deleteMany({ where: { id: { in: ids } } });
      return { deleted: result.count, fileUrls: [...fileUrls] };
    });

    const remainingUrls = new Set<string>();
    if (deletion.fileUrls.length > 0) {
      const [profiles, materials, announcementAttachments, taskAttachments, submissionAttachments, questions] = await Promise.all([
        db.user.findMany({ where: { fotoProfil: { in: deletion.fileUrls } }, select: { fotoProfil: true } }),
        db.materi.findMany({ where: { url: { in: deletion.fileUrls } }, select: { url: true } }),
        db.lampiran.findMany({
          where: { OR: [{ url: { in: deletion.fileUrls } }, { thumbnail: { in: deletion.fileUrls } }] },
          select: { url: true, thumbnail: true },
        }),
        db.lampiranTugas.findMany({
          where: { OR: [{ url: { in: deletion.fileUrls } }, { thumbnail: { in: deletion.fileUrls } }] },
          select: { url: true, thumbnail: true },
        }),
        db.lampiranTugasSubmission.findMany({
          where: { OR: [{ url: { in: deletion.fileUrls } }, { thumbnail: { in: deletion.fileUrls } }] },
          select: { url: true, thumbnail: true },
        }),
        db.soal.findMany({ where: { gambar: { in: deletion.fileUrls } }, select: { gambar: true } }),
      ]);
      for (const profile of profiles) addFileUrls(remainingUrls, profile.fotoProfil);
      for (const material of materials) addFileUrls(remainingUrls, material.url);
      for (const attachment of [...announcementAttachments, ...taskAttachments, ...submissionAttachments]) {
        addFileUrls(remainingUrls, attachment.url, attachment.thumbnail);
      }
      for (const question of questions) addFileUrls(remainingUrls, question.gambar);
    }
    const orphanedUrls = deletion.fileUrls.filter((url) => !remainingUrls.has(url));
    const fileCleanupFailures = await deleteStoredFiles(orphanedUrls);

    return NextResponse.json({
      message: `${deletion.deleted} ${resource} berhasil dihapus.`,
      ...(fileCleanupFailures > 0 && {
        warning: "Sebagian file tersimpan gagal dihapus. Data sudah terhapus.",
      }),
      data: { resource, deleted: deletion.deleted, fileCleanupFailures },
    });
  } catch (error: unknown) {
    return errorResponse(error);
  }
}
