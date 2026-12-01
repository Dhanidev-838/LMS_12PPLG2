import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { ADMIN_TIER, requireRole } from "@/lib/rbac";
import { calculateObjectiveScore } from "@/lib/assessment-score";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  try {
    const session = await getSession();
    requireRole(session, ["GURU", "SISWA", ...ADMIN_TIER]);

    const { id: kelasId } = await params;
    const kelas = await db.kelas.findUnique({
      where: { id: kelasId },
      select: {
        id: true,
        judul: true,
        siswa: {
          select: {
            siswa: { select: { id: true, nama: true, nis: true, role: true } },
          },
        },
        guruMapel: { select: { guruId: true } },
      },
    });

    if (!kelas) return NextResponse.json({ error: "Kelas tidak ditemukan." }, { status: 404 });

    const students = kelas.siswa
      .map(({ siswa }) => siswa)
      .filter((student) => student.role === "SISWA");
    const studentIds = students.map((student) => student.id);

    if (session!.role === "GURU" && !kelas.guruMapel.some((assignment) => assignment.guruId === session!.userId)) {
      return NextResponse.json({ error: "Anda tidak mengajar di kelas ini." }, { status: 403 });
    }

    const currentStudent = students.find((student) => student.id === session!.userId);
    if (session!.role === "SISWA" && !currentStudent) {
      return NextResponse.json({ error: "Anda bukan anggota kelas ini." }, { status: 403 });
    }

    const [
      assessmentLinks,
      taskLinks,
      announcements,
      materials,
    ] = await Promise.all([
      db.asesmenKelas.findMany({
        where: { kelasId, asesmen: { status: "SELESAI" } },
        select: {
          asesmen: {
            select: {
              id: true,
              judul: true,
              tipe: true,
              publishedAt: true,
              createdAt: true,
              updatedAt: true,
              mapel: { select: { nama: true } },
              soal: {
                select: {
                  id: true,
                  tipe: true,
                  opsi: { select: { id: true, isBenar: true } },
                },
              },
              submission: {
                where: { siswaId: { in: studentIds } },
                select: {
                  siswaId: true,
                  status: true,
                  nilaiAkhir: true,
                  submittedAt: true,
                  jawaban: {
                    select: {
                      soalId: true,
                      opsiDipilih: { select: { opsiJawabanId: true } },
                    },
                  },
                },
              },
            },
          },
        },
      }),
      db.tugasKelas.findMany({
        where: { kelasId, tugas: { publishedAt: { not: null } } },
        select: {
          tugas: {
            select: {
              id: true,
              judul: true,
              publishedAt: true,
              deadlineAt: true,
              submission: {
                where: { siswaId: { in: studentIds } },
                select: { siswaId: true, status: true, submittedAt: true },
              },
            },
          },
        },
      }),
      db.pengumuman.findMany({ where: { kelasId }, select: { createdAt: true } }),
      db.materiKelas.findMany({
        where: { kelasId },
        select: { materi: { select: { createdAt: true } } },
      }),
    ]);

    const assessments = assessmentLinks.map(({ asesmen }) => asesmen);
    const tasks = taskLinks.map(({ tugas }) => tugas);
    const expectedAssessments = assessments.length * students.length;
    const expectedTasks = tasks.length * students.length;
    const assessmentSubmissions = assessments.flatMap((assessment) =>
      assessment.submission.filter((submission) => submission.status === "SUDAH")
    );
    const scoreFor = (
      assessment: (typeof assessments)[number],
      submission: (typeof assessmentSubmissions)[number]
    ) => submission.nilaiAkhir
      ?? calculateObjectiveScore(assessment.soal, submission.jawaban);
    const allAssessmentScores = assessments.flatMap((assessment) =>
      assessment.submission
        .filter((submission) => submission.status === "SUDAH")
        .map((submission) => scoreFor(assessment, submission))
    );
    const average = (scores: number[]) =>
      scores.length ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : null;
    const submittedTasks = tasks.flatMap((task) =>
      task.submission.filter((submission) => submission.status === "SUDAH")
    );
    const lateTaskSubmissions = tasks.flatMap((task) =>
      task.deadlineAt
        ? task.submission.filter(
            (submission) =>
              submission.status === "SUDAH"
              && submission.submittedAt !== null
              && submission.submittedAt > task.deadlineAt!
          )
        : []
    );
    const overdueMissingTasks = tasks.reduce((count, task) => {
      if (!task.deadlineAt || task.deadlineAt > new Date()) return count;
      const submittedStudentIds = new Set(
        task.submission
          .filter((submission) => submission.status === "SUDAH")
          .map((submission) => submission.siswaId)
      );
      return count + students.filter((student) => !submittedStudentIds.has(student.id)).length;
    }, 0);

    const activityStart = Date.now() - 28 * 24 * 60 * 60 * 1000;
    const activity = Array.from({ length: 4 }, (_, index) => ({
      label: `Minggu ${index + 1}`,
      announcements: 0,
      materials: 0,
      tasks: 0,
      assessments: 0,
    }));
    function recordActivity(date: Date | null, type: keyof Omit<(typeof activity)[number], "label">) {
      if (!date) return;
      const offset = date.getTime() - activityStart;
      if (offset < 0 || offset >= 28 * 24 * 60 * 60 * 1000) return;
      activity[Math.floor(offset / (7 * 24 * 60 * 60 * 1000))][type] += 1;
    }
    announcements.forEach(({ createdAt }) => recordActivity(createdAt, "announcements"));
    materials.forEach(({ materi }) => recordActivity(materi.createdAt, "materials"));
    tasks.forEach(({ publishedAt }) => recordActivity(publishedAt, "tasks"));
    assessments.forEach((assessment) =>
      recordActivity(assessment.publishedAt ?? assessment.updatedAt ?? assessment.createdAt, "assessments")
    );

    const subjectScores = new Map<string, number[]>();
    for (const assessment of assessments) {
      const subject = assessment.mapel?.nama ?? "Tanpa mata pelajaran";
      const values = subjectScores.get(subject) ?? [];
      values.push(
        ...assessment.submission
          .filter((submission) => submission.status === "SUDAH")
          .map((submission) => scoreFor(assessment, submission))
      );
      subjectScores.set(subject, values);
    }

    const studentRows = students.map((student) => {
      const studentAssessments = assessments.flatMap((assessment) =>
        assessment.submission.filter((submission) => submission.siswaId === student.id)
      );
      const studentTasks = tasks.flatMap((task) =>
        task.submission.filter((submission) => submission.siswaId === student.id)
      );
      const grades = assessments.flatMap((assessment) =>
        assessment.submission
          .filter((submission) => submission.siswaId === student.id && submission.status === "SUDAH")
          .map((submission) => scoreFor(assessment, submission))
      );

      return {
        id: student.id,
        nama: student.nama,
        nis: student.nis,
        averageScore: average(grades),
        assessmentsSubmitted: studentAssessments.filter((submission) => submission.status === "SUDAH").length,
        assessmentsExpected: assessments.length,
        tasksSubmitted: studentTasks.filter((submission) => submission.status === "SUDAH").length,
        tasksExpected: tasks.length,
      };
    });

    const ownRow = studentRows.find((student) => student.id === session!.userId) ?? null;
    const responseData = {
      className: kelas.judul,
      studentCount: students.length,
      assessments: {
        count: assessments.length,
        submitted: assessmentSubmissions.length,
        expected: expectedAssessments,
        graded: allAssessmentScores.length,
        averageScore: average(allAssessmentScores),
        completionRate: expectedAssessments
          ? Math.round((assessmentSubmissions.length / expectedAssessments) * 100)
          : null,
      },
      tasks: {
        count: tasks.length,
        submitted: submittedTasks.length,
        expected: expectedTasks,
        completionRate: expectedTasks ? Math.round((submittedTasks.length / expectedTasks) * 100) : null,
        lateSubmissions: lateTaskSubmissions.length,
        overdueMissing: overdueMissingTasks,
      },
      activity,
      subjects: [...subjectScores.entries()]
        .map(([name, scores]) => ({ name, averageScore: average(scores), gradedCount: scores.length }))
        .sort((left, right) => (right.averageScore ?? -1) - (left.averageScore ?? -1)),
      assessmentsDetail: assessments.map((assessment) => {
        const submitted = assessment.submission.filter((submission) => submission.status === "SUDAH");
        const grades = submitted.map((submission) => scoreFor(assessment, submission));
        return {
          id: assessment.id,
          title: assessment.judul,
          type: assessment.tipe,
          subject: assessment.mapel?.nama ?? null,
          submitted: submitted.length,
          expected: students.length,
          graded: grades.length,
          averageScore: average(grades),
        };
      }),
      ...(session!.role === "SISWA" ? { ownPerformance: ownRow } : { students: studentRows }),
    };

    return NextResponse.json({ data: responseData });
  } catch (error: unknown) {
    const name = error instanceof Error ? error.name : "";
    const message = error instanceof Error ? error.message : "Terjadi kesalahan.";
    const status = name === "UnauthorizedError" ? 401 : name === "ForbiddenError" ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
