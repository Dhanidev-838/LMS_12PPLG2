"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AcademicPerformanceSummary from "@/components/AcademicPerformanceSummary";
import { useLanguage } from "@/lib/i18n";

interface DashboardData {
  statistik: {
    rataRataNilai: number;
    submissionDinilai: number;
    tugasDinilai: number;
    rataRataNilaiTugas: number;
  };
  akademik: {
    rataRataPerKelas: { label: string; nilai: number | null }[];
    rataRataPerMapel: { label: string; nilai: number | null }[];
  };
}

export default function SuperAdminPerformaAkademikPage() {
  const { t } = useLanguage();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/admin/dashboard")
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "Gagal memuat performa akademik.");
        if (active) setData(payload.data ?? null);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Gagal memuat performa akademik.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <p className="text-sm text-muted-foreground">{t("Memuat performa akademik...")}</p>;
  if (error || !data) {
    return (
      <div className="rounded-[var(--radius-card)] border border-danger bg-danger-subtle p-5">
        <p className="text-sm font-semibold text-danger">{t(error || "Performa akademik tidak tersedia.")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Link href="/super-admin?tab=PERFORMA" className="inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-accent-text">
        ← {t("Kembali")}
      </Link>
      <AcademicPerformanceSummary
        rataRataNilai={data.statistik.rataRataNilai}
        rataRataNilaiTugas={data.statistik.rataRataNilaiTugas}
        asesmenDinilai={data.statistik.submissionDinilai}
        tugasDinilai={data.statistik.tugasDinilai}
        rataRataPerKelas={data.akademik.rataRataPerKelas}
        rataRataPerMapel={data.akademik.rataRataPerMapel}
      />
    </div>
  );
}
