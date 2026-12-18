"use client";

import { useEffect, useState } from "react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import RolePageHero from "@/components/shared/RolePageHero";
import { intlLocaleCodes, useLanguage } from "@/lib/i18n";

type RangeKey = "semua" | "minggu" | "bulan" | "3bulan" | "tahun";

type PendingStudentItem = {
  type: "TUGAS" | "ESSAY";
  label: string;
  submittedAt: string | null;
};

type PendingStudent = {
  id: string;
  nama: string;
  kelas: string;
  items: PendingStudentItem[];
};

type PerformanceSummary = {
  rataRataNilaiSeluruhAsesmen: number | null;
  totalTugasDibuat: number;
  totalTugasDikumpulkan: number;
  persentasePengumpulanTugas: number;
  essayBelumDinilai: number;
  siswaBelumDinilai: PendingStudent[];
};

type PerformanceData = {
  range: RangeKey;
  summary: PerformanceSummary;
};

const RANGE_OPTIONS: Array<{ key: RangeKey; label: string }> = [
  { key: "semua", label: "Semua" },
  { key: "minggu", label: "Minggu ini" },
  { key: "bulan", label: "Bulan ini" },
  { key: "3bulan", label: "3 Bulan Terakhir" },
  { key: "tahun", label: "Tahun ini" },
];

function StatCard({ label, value, helper }: { label: string; value: string; helper: string }) {
  const { t } = useLanguage();
  return (
    <div className="rounded-[var(--radius-card)] border border-border bg-surface p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t(label)}</p>
      <p className="mt-2 text-3xl font-bold text-foreground">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{t(helper)}</p>
    </div>
  );
}

function formatNumber(value: number, locale: "id" | "en" | "de" | "ja"): string {
  return new Intl.NumberFormat(intlLocaleCodes[locale]).format(value);
}

function formatPercent(value: number): string {
  return `${Number(value).toFixed(1)}%`;
}

function formatAverage(value: number | null): string {
  return value === null ? "—" : value.toFixed(1);
}

export default function GuruPerformaAkademikPage() {
  const { locale, t } = useLanguage();
  const [selectedRange, setSelectedRange] = useState<RangeKey>("semua");
  const [data, setData] = useState<PerformanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;

    async function loadData() {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`/api/guru/performa?range=${selectedRange}`);
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "Gagal memuat performa akademik.");
        if (!ignore) setData(payload.data ?? null);
      } catch (cause) {
        if (!ignore) setError(cause instanceof Error ? t(cause.message) : t("Gagal memuat performa akademik."));
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    void loadData();
    return () => {
      ignore = true;
    };
  }, [selectedRange, t]);

  if (loading) {
    return (
      <div className="guru-performance-page space-y-6">
        <div className="rounded-[var(--radius-card)] border border-border bg-surface p-5">
          <div className="h-6 w-40 animate-pulse rounded bg-slate-200" />
          <div className="mt-4 h-10 w-72 animate-pulse rounded bg-slate-200" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-32 animate-pulse rounded-[var(--radius-card)] border border-border bg-surface p-5" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="guru-performance-page border border-red-200 bg-red-50 p-6 text-red-700">
        <p className="text-lg font-bold">{t("Gagal memuat data performa akademik")}</p>
        <p className="mt-2 text-sm">{error}</p>
        <Button className="mt-4" size="sm" onClick={() => setSelectedRange((current) => current)}>
          {t("Coba lagi")}
        </Button>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="guru-performance-page border border-dashed border-border bg-white p-6 text-center">
        <p className="text-lg font-semibold text-foreground">{t("Belum ada data performa")}</p>
        <p className="mt-2 text-sm text-muted-foreground">{t("Data akan muncul setelah Anda membuat dan mengirim asesmen atau tugas.")}</p>
      </div>
    );
  }

  return (
    <div className="guru-performance-page space-y-6">
      <RolePageHero
        eyebrow={t("Performa Akademik")}
        title={t("Ringkasan evaluasi kelas dan tugas")}
        description={t("Pantau hasil asesmen, pengumpulan tugas, dan penilaian siswa.")}
        summary={{
          label: t("Menunggu penilaian"),
          value: data.summary.essayBelumDinilai,
          description: t("Essay siswa yang perlu diperiksa"),
        }}
      >
        {RANGE_OPTIONS.map((option) => (
          <Button
            key={option.key}
            size="sm"
            variant={selectedRange === option.key ? "primary" : "outline"}
            className="!rounded-[var(--radius-control)]"
            onClick={() => setSelectedRange(option.key)}
          >
            {t(option.label)}
          </Button>
        ))}
      </RolePageHero>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Rata-rata Asesmen" value={formatAverage(data.summary.rataRataNilaiSeluruhAsesmen)} helper="Nilai asesmen" />
        <StatCard label="Tugas Dikumpulkan" value={formatNumber(data.summary.totalTugasDikumpulkan, locale)} helper="Submission siswa" />
        <StatCard label="Menunggu Penilaian" value={formatNumber(data.summary.essayBelumDinilai, locale)} helper="Essay yang perlu diperiksa" />
        <StatCard label="Persentase Pengumpulan" value={formatPercent(data.summary.persentasePengumpulanTugas)} helper="Dari tugas yang dibuat" />
      </div>

      <section className="rounded-[var(--radius-card)] border border-border bg-surface p-5">
        <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-sm font-bold text-foreground">{t("Siswa yang perlu dinilai")}</h2>
            <p className="mt-1 text-xs text-muted-foreground">{t("Tugas dan essay yang belum selesai dinilai.")}</p>
          </div>
          <Badge tone="amber" className="shrink-0 whitespace-nowrap">
            {data.summary.siswaBelumDinilai.length} {t("siswa")}
          </Badge>
        </div>

        {data.summary.siswaBelumDinilai.length === 0 ? (
          <p className="mt-4 rounded-lg border border-dashed border-border bg-surface-muted p-4 text-sm text-muted-foreground">
            {t("Tidak ada siswa yang menunggu penilaian.")}
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {data.summary.siswaBelumDinilai.map((student) => (
              <div key={student.id} className="rounded-[var(--radius-card)] border border-border bg-surface-muted p-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-semibold text-foreground">{student.nama}</p>
                    <p className="text-xs text-muted-foreground">{student.kelas}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {student.items.map((item, index) => (
                      <Badge key={`${student.id}-${index}`} tone={item.type === "ESSAY" ? "amber" : "brand"}>
                        {item.type === "ESSAY" ? t("Essay") : t("Tugas")}
                      </Badge>
                    ))}
                  </div>
                </div>
                <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                  {student.items.map((item, index) => (
                    <li key={`${student.id}-${index}`} className="flex flex-wrap items-center justify-between gap-3 border border-border bg-white px-3 py-2">
                      <span>{item.label}</span>
                      <span className="text-xs text-muted-foreground">
                        {item.type === "TUGAS" && item.submittedAt
                          ? new Date(item.submittedAt).toLocaleDateString(intlLocaleCodes[locale])
                          : t("Essay menunggu review")}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
