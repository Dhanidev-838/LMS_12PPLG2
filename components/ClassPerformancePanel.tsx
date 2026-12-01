"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/lib/i18n";

interface ActivityWeek {
  label: string;
  announcements: number;
  materials: number;
  tasks: number;
  assessments: number;
}

interface AssessmentDetail {
  id: string;
  title: string;
  type: "KUIS" | "UJIAN";
  subject: string | null;
  submitted: number;
  expected: number;
  graded: number;
  averageScore: number | null;
}

interface StudentPerformance {
  id: string;
  nama: string;
  nis: string | null;
  averageScore: number | null;
  assessmentsSubmitted: number;
  assessmentsExpected: number;
  tasksSubmitted: number;
  tasksExpected: number;
}

interface ClassPerformance {
  className: string;
  studentCount: number;
  assessments: {
    count: number;
    submitted: number;
    expected: number;
    graded: number;
    averageScore: number | null;
    completionRate: number | null;
  };
  tasks: {
    count: number;
    submitted: number;
    expected: number;
    completionRate: number | null;
    lateSubmissions: number;
    overdueMissing: number;
  };
  activity: ActivityWeek[];
  subjects: { name: string; averageScore: number | null; gradedCount: number }[];
  assessmentsDetail: AssessmentDetail[];
  students?: StudentPerformance[];
  ownPerformance?: StudentPerformance | null;
}

const chartSeries = [
  { key: "announcements", label: "Pengumuman", color: "#8B5CF6" },
  { key: "materials", label: "Materi", color: "#06B6D4" },
  { key: "tasks", label: "Tugas", color: "#F59E0B" },
  { key: "assessments", label: "Asesmen", color: "#4F6BED" },
] as const;

export default function ClassPerformancePanel({ classId }: { classId: string }) {
  const { t } = useLanguage();
  const [data, setData] = useState<ClassPerformance | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/kelas/${encodeURIComponent(classId)}/performa`)
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "Gagal memuat performa kelas.");
        if (!cancelled) setData(payload.data);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(cause instanceof Error ? t(cause.message) : t("Gagal memuat performa kelas."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [classId, t]);

  if (loading) {
    return <p className="rounded-xl border border-border bg-surface p-4 text-sm text-muted-foreground">{t("Memuat performa kelas...")}</p>;
  }
  if (error || !data) {
    return <p role="alert" className="rounded-xl border border-danger/30 bg-danger-subtle p-4 text-sm text-danger">{error || t("Gagal memuat performa kelas.")}</p>;
  }

  const isStudentView = data.ownPerformance !== undefined;
  const averageLabel = (value: number | null) => value === null ? "—" : `${value}%`;
  const rateLabel = (value: number | null) => value === null ? "—" : `${value}%`;
  const maxSubjectScore = Math.max(1, ...data.subjects.map((subject) => subject.averageScore ?? 0));
  const activityMax = Math.max(
    1,
    ...data.activity.map((week) => chartSeries.reduce((sum, series) => sum + week[series.key], 0))
  );
  const activityPlotTop = 18;
  const activityPlotBottom = 154;
  const activityPlotHeight = activityPlotBottom - activityPlotTop;
  const barWidth = 52;
  const groupWidth = 128;
  const activitySvgWidth = 4 * groupWidth + 24;

  return (
    <section aria-labelledby="class-performance-title" className="mt-6 space-y-4 rounded-[var(--radius-card)] border border-border bg-surface p-4 sm:p-5">
      <header>
        <p className="text-xs font-bold uppercase tracking-wide text-accent-text">{t("Analitik kelas")}</p>
        <h2 id="class-performance-title" className="mt-1 text-lg font-bold text-foreground">{t("Performa Akademik Kelas")}</h2>
        <p className="mt-1 text-xs font-semibold text-foreground">{t("Kelas")}: {data.className}</p>
        <p className="mt-1 text-xs text-muted-foreground">{t("Ringkasan nilai asesmen dan progres tugas kelas ini.")}</p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label={t("Rata-rata nilai asesmen")} value={averageLabel(data.assessments.averageScore)} detail={`${data.assessments.graded} ${t("nilai tersedia")}`} />
        <SummaryCard label={t("Partisipasi asesmen")} value={rateLabel(data.assessments.completionRate)} detail={`${data.assessments.submitted}/${data.assessments.expected} ${t("pengumpulan")}`} />
        <SummaryCard label={t("Pengumpulan tugas")} value={rateLabel(data.tasks.completionRate)} detail={`${data.tasks.submitted}/${data.tasks.expected} ${t("pengumpulan")}`} />
        <SummaryCard label={t("Tugas perlu ditindaklanjuti")} value={String(data.tasks.lateSubmissions + data.tasks.overdueMissing)} detail={`${data.tasks.lateSubmissions} ${t("terlambat")} · ${data.tasks.overdueMissing} ${t("belum dikumpulkan melewati tenggat")}`} />
      </div>
      <p className="text-[11px] text-muted-foreground">{t("Untuk asesmen dengan esai yang belum dinilai, nilai sementara hanya menghitung soal objektif.")}</p>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <section className="min-w-0 rounded-xl border border-border p-3 sm:p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-sm font-bold text-foreground">{t("Aktivitas kelas")}</h3>
            <span className="text-xs text-muted-foreground">{t("4 minggu terakhir")}</span>
          </div>
          {data.activity.every((week) => chartSeries.every((series) => week[series.key] === 0)) ? (
            <p className="py-12 text-center text-sm text-muted-foreground">{t("Belum ada aktivitas dalam periode ini.")}</p>
          ) : (
            <>
              <div className="mt-3 overflow-x-auto">
                <svg
                  role="img"
                  aria-label={t("Grafik aktivitas kelas per minggu")}
                  viewBox={`0 0 ${activitySvgWidth} 190`}
                  className="h-52 min-w-[560px] w-full"
                >
                  <line x1="20" y1={activityPlotBottom} x2={activitySvgWidth - 8} y2={activityPlotBottom} stroke="var(--border)" />
                  {data.activity.map((week, weekIndex) => {
                    const x = 38 + weekIndex * groupWidth;
                    let y = activityPlotBottom;
                    const total = chartSeries.reduce((sum, series) => sum + week[series.key], 0);
                    return (
                      <g key={week.label}>
                        {chartSeries.map((series) => {
                          const value = week[series.key];
                          const height = (value / activityMax) * activityPlotHeight;
                          y -= height;
                          return (
                            <g key={series.key}>
                              <rect x={x} y={y} width={barWidth} height={height} rx="3" fill={series.color}>
                                <title>{`${t(series.label)}: ${value}`}</title>
                              </rect>
                            </g>
                          );
                        })}
                        <text x={x + barWidth / 2} y={Math.max(12, y - 6)} textAnchor="middle" className="fill-foreground text-[11px] font-semibold">{total}</text>
                        <text x={x + barWidth / 2} y="176" textAnchor="middle" className="fill-muted-foreground text-[11px]">{t("Minggu")} {weekIndex + 1}</text>
                      </g>
                    );
                  })}
                </svg>
              </div>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
                {chartSeries.map((series) => (
                  <span key={series.key} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                    <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: series.color }} />
                    {t(series.label)}
                  </span>
                ))}
              </div>
            </>
          )}
        </section>

        <section className="rounded-xl border border-border p-3 sm:p-4">
          <h3 className="text-sm font-bold text-foreground">{t("Rata-rata nilai per mata pelajaran")}</h3>
          {data.subjects.length === 0 ? (
            <p className="py-8 text-sm text-muted-foreground">{t("Belum ada nilai asesmen.")}</p>
          ) : (
            <div className="mt-4 space-y-4">
              {data.subjects.map((subject) => (
                <div key={subject.name}>
                  <div className="mb-1 flex items-center justify-between gap-3 text-xs">
                    <span className="truncate font-medium text-foreground">{t(subject.name)}</span>
                    <span className="shrink-0 text-muted-foreground">{averageLabel(subject.averageScore)}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                    <div className="h-full rounded-full bg-accent" style={{ width: `${((subject.averageScore ?? 0) / maxSubjectScore) * 100}%` }} />
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">{subject.gradedCount} {t("nilai tersedia")}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {isStudentView ? (
        <StudentSummary data={data} averageLabel={averageLabel} t={t} />
      ) : (
        <>
          <section className="overflow-hidden rounded-xl border border-border">
            <h3 className="border-b border-border px-4 py-3 text-sm font-bold text-foreground">{t("Rincian asesmen kelas")}</h3>
            {data.assessmentsDetail.length === 0 ? (
              <p className="p-4 text-sm text-muted-foreground">{t("Belum ada asesmen untuk kelas ini.")}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] text-left text-xs">
                  <thead className="bg-surface-muted text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">{t("Asesmen")}</th>
                      <th className="px-3 py-2.5 font-semibold">{t("Mata Pelajaran")}</th>
                      <th className="px-3 py-2.5 font-semibold">{t("Dikerjakan")}</th>
                      <th className="px-3 py-2.5 font-semibold">{t("Nilai tersedia")}</th>
                      <th className="px-4 py-2.5 text-right font-semibold">{t("Rata-rata nilai")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.assessmentsDetail.map((assessment) => (
                      <tr key={assessment.id} className="border-t border-border">
                        <td className="px-4 py-3">
                          <span className="font-semibold text-foreground">{t(assessment.title)}</span>
                          <span className="ml-2 text-muted-foreground">{t(assessment.type === "KUIS" ? "Kuis" : "Ujian Online")}</span>
                        </td>
                        <td className="px-3 py-3 text-muted-foreground">{assessment.subject ? t(assessment.subject) : "—"}</td>
                        <td className="px-3 py-3 text-muted-foreground">{assessment.submitted}/{assessment.expected}</td>
                        <td className="px-3 py-3 text-muted-foreground">{assessment.graded}</td>
                        <td className="px-4 py-3 text-right font-semibold text-foreground">{averageLabel(assessment.averageScore)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="overflow-hidden rounded-xl border border-border">
            <h3 className="border-b border-border px-4 py-3 text-sm font-bold text-foreground">{t("Performa per siswa")}</h3>
            {!data.students?.length ? (
              <p className="p-4 text-sm text-muted-foreground">{t("Belum ada siswa di kelas ini.")}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead className="bg-surface-muted text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">{t("Siswa")}</th>
                      <th className="px-3 py-2.5 font-semibold">{t("Rata-rata nilai")}</th>
                      <th className="px-3 py-2.5 font-semibold">{t("Asesmen selesai")}</th>
                      <th className="px-3 py-2.5 font-semibold">{t("Tugas terkumpul")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.students.map((student) => (
                      <tr key={student.id} className="border-t border-border">
                        <td className="px-4 py-3">
                          <span className="font-semibold text-foreground">{student.nama}</span>
                          {student.nis && <span className="ml-2 text-muted-foreground">{student.nis}</span>}
                        </td>
                        <td className="px-3 py-3 font-semibold text-foreground">{averageLabel(student.averageScore)}</td>
                        <td className="px-3 py-3 text-muted-foreground">{student.assessmentsSubmitted}/{student.assessmentsExpected}</td>
                        <td className="px-3 py-3 text-muted-foreground">{student.tasksSubmitted}/{student.tasksExpected}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </section>
  );
}

function SummaryCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface-muted/40 p-3">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-bold text-foreground">{value}</p>
      <p className="mt-1 text-[11px] text-muted-foreground">{detail}</p>
    </div>
  );
}

function StudentSummary({
  data,
  averageLabel,
  t,
}: {
  data: ClassPerformance;
  averageLabel: (value: number | null) => string;
  t: (value: string) => string;
}) {
  const own = data.ownPerformance;
  if (!own) {
    return <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">{t("Belum ada data performa kamu.")}</p>;
  }
  return (
    <section className="rounded-xl border border-border p-4">
      <h3 className="text-sm font-bold text-foreground">{t("Performa kamu")}</h3>
      <p className="mt-1 text-xs text-muted-foreground">{t("Ringkasan ini hanya menampilkan data milikmu.")}</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <SummaryCard label={t("Rata-rata nilai asesmen")} value={averageLabel(own.averageScore)} detail={t("Dari asesmen yang sudah dinilai")} />
        <SummaryCard label={t("Asesmen selesai")} value={`${own.assessmentsSubmitted}/${own.assessmentsExpected}`} detail={t("Jumlah asesmen kelas yang kamu kerjakan")} />
        <SummaryCard label={t("Tugas terkumpul")} value={`${own.tasksSubmitted}/${own.tasksExpected}`} detail={t("Jumlah tugas kelas yang kamu kumpulkan")} />
      </div>
    </section>
  );
}
