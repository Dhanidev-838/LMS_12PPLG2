"use client";

import { useLanguage } from "@/lib/i18n";

interface AcademicPerformanceSummaryProps {
  rataRataNilai: number;
  rataRataNilaiTugas: number;
  asesmenDinilai: number;
  tugasDinilai: number;
  rataRataPerKelas: { label: string; nilai: number | null }[];
  rataRataPerMapel: { label: string; nilai: number | null }[];
}

export default function AcademicPerformanceSummary({
  rataRataNilai,
  rataRataNilaiTugas,
  asesmenDinilai,
  tugasDinilai,
  rataRataPerKelas,
  rataRataPerMapel,
}: AcademicPerformanceSummaryProps) {
  const { t } = useLanguage();
  const metrics = [
    [t("Rata-rata asesmen"), rataRataNilai, t("Nilai asesmen")],
    [t("Rata-rata tugas"), rataRataNilaiTugas, t("Nilai tugas")],
    [t("Asesmen dinilai"), asesmenDinilai, t("Submission asesmen")],
    [t("Tugas dinilai"), tugasDinilai, t("Submission tugas")],
  ] as const;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-[.12em] text-accent-text">{t("Performa Akademik")}</p>
        <h1 className="mt-2 text-2xl font-bold text-foreground">{t("Ringkasan nilai akademik")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t("Hanya menampilkan nilai asesmen dan tugas.")}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map(([label, value, caption]) => (
          <div key={label} className="rounded-[var(--radius-card)] border border-border bg-surface p-4">
            <p className="text-xs font-semibold text-muted-foreground">{label}</p>
            <p className="mt-3 text-3xl font-bold text-foreground">{value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{caption}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        {[
          { title: t("Rata-rata per kelas"), items: rataRataPerKelas },
          { title: t("Rata-rata per mata pelajaran"), items: rataRataPerMapel },
        ].map((section) => (
          <section key={section.title} className="rounded-[var(--radius-card)] border border-border bg-surface p-5">
            <h2 className="text-sm font-bold text-foreground">{section.title}</h2>
            <div className="mt-4 space-y-3">
              {section.items.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("Belum ada data nilai.")}</p>
              ) : section.items.slice(0, 8).map((item) => (
                <div key={item.label} className="flex items-center justify-between gap-3">
                  <span className="truncate text-sm text-foreground">{item.label}</span>
                  <span className="text-sm font-bold text-accent-text">{item.nilai ?? "-"}</span>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
