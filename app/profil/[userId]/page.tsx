// app/profil/[userId]/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import ModalEditProfil from "@/components/ModalEditProfil";
import { useAdminTheme } from "@/lib/use-admin-theme";
import ThemeToggle from "@/components/shared/theme-toggle";
import styles from "@/app/admin/admin.module.css";
import { useLanguage } from "@/lib/i18n";
import StudentPerformanceView from "@/components/StudentPerformanceView";
import RoleSidebar from "@/components/RoleSidebar";
import FeedbackDialog from "@/components/FeedbackDialog";
import FeedbackNotificationBell from "@/components/FeedbackNotificationBell";


type Role = "ADMIN" | "SUPER_ADMIN" | "KEPSEK" | "KURIKULUM" | "GURU" | "SISWA";

interface ProfilData {
  id: string;
  nama: string;
  role: Role;
  fotoProfil: string | null;
  deskripsi: string | null;
  jenisKelamin: string | null;
  rombel: string | null;
  jurusan: string | null;
  mapel: string[];
  nis: string | null;
  nik: string | null;
  bolehLihatIdentitas: boolean;
  isSelf: boolean;
  accountStatus: "ACTIVE" | "INACTIVE";
}

const roleLabel: Record<Role, string> = {
  ADMIN: "Admin",
  SUPER_ADMIN: "Super Admin",
  KEPSEK: "Kepsek",
  KURIKULUM: "Kurikulum",
  GURU: "Guru",
  SISWA: "Siswa",
};

export default function ProfilPage() {
  const router = useRouter();
  const params = useParams();
  const userId = params.userId as string;
  const { t } = useLanguage();

  const [me, setMe] = useState<{ id: string; nama: string; role: Role; fotoProfil: string | null } | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [theme, setTheme] = useAdminTheme();
  const [showFeedback, setShowFeedback] = useState(false);

  const [profil, setProfil] = useState<ProfilData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showEdit, setShowEdit] = useState(false);
  const [showStudentPerformance, setShowStudentPerformance] = useState(false);

  useEffect(() => {
    fetch("/api/me")
      .then((res) => res.json())
      .then((data) => setMe(data.data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadProfil();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  useEffect(() => {
    document.documentElement.setAttribute("data-admin-theme", theme);
    return () => document.documentElement.removeAttribute("data-admin-theme");
  }, [theme]);

  useEffect(() => {
    const syncPerformanceView = () => {
      setShowStudentPerformance(new URLSearchParams(window.location.search).get("view") === "performa");
    };
    syncPerformanceView();
    window.addEventListener("popstate", syncPerformanceView);
    return () => window.removeEventListener("popstate", syncPerformanceView);
  }, []);

  async function loadProfil() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/profil/${userId}`);
      const data = await res.json();
      if (!res.ok) {
        setError(t(data.error ?? "Gagal memuat profil."));
        setLoading(false);
        return;
      }
      setProfil(data.data);
    } catch {
      setError(t("Terjadi kesalahan."));
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth", { method: "DELETE" });
    router.push("/login");
    router.refresh();
  }

  function openFeedback() {
    if (me?.role === "ADMIN") {
      router.push("/admin?tab=MASUKAN");
      return;
    }
    if (me?.role === "SUPER_ADMIN") {
      router.push("/super-admin?tab=MASUKAN");
      return;
    }
    setShowFeedback(true);
  }

  function toggleSidebar() {
    if (window.innerWidth >= 1024) {
      setSidebarCollapsed((value) => !value);
      return;
    }
    setSidebarOpen((value) => !value);
  }

  const dashboardLabel = me
    ? me.role === "ADMIN"
      ? "Dashboard Admin"
      : me.role === "SUPER_ADMIN"
      ? "Dashboard Super Admin"
      : me.role === "KEPSEK"
      ? "Dashboard Kepsek"
      : me.role === "KURIKULUM"
      ? "Dashboard Kurikulum"
      : me.role === "GURU"
      ? "Dashboard Guru"
      : "Dashboard Siswa"
    : "Dashboard";

  const isSiswa = profil?.role === "SISWA";
  const isGuru = profil?.role === "GURU";
  const canViewStudentPerformance = Boolean(
    isSiswa && !profil?.isSelf && me && ["ADMIN", "SUPER_ADMIN", "KEPSEK", "KURIKULUM", "GURU"].includes(me.role),
  );
  const dashboardHref = me?.role === "SUPER_ADMIN" ? "/super-admin" : me?.role === "ADMIN" ? "/admin" : me?.role === "KEPSEK" ? "/kepsek" : me?.role === "KURIKULUM" ? "/kurikulum" : me?.role === "GURU" ? "/guru" : "/siswa";

  function goBack() {
    if (window.history.length > 1) router.back();
    else router.push(dashboardHref);
  }

  return (
    <div data-admin-theme={theme} className={`admin-shell ${styles.root} flex min-h-screen flex-col bg-background text-foreground`}>
      <header className="no-print sticky top-0 z-40 flex h-[68px] items-center justify-between border-b border-border bg-surface px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            onClick={toggleSidebar}
            aria-label={t("Toggle sidebar")}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-surface-muted"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <div className="relative h-8 w-8 flex-shrink-0">
            <Image src="/Logo1.png" alt="Classify" fill sizes="32px" className="rounded-[9px] object-contain" />
          </div>
          <span className="text-[17px] font-bold tracking-[-.04em]">Classify</span>
        </div>

        <div className="flex items-center gap-3">
          {(me?.role === "ADMIN" || me?.role === "SUPER_ADMIN") && (
            <FeedbackNotificationBell onOpenInbox={openFeedback} />
          )}
          <ThemeToggle
            theme={theme}
            onToggle={() => setTheme((value) => (value === "light" ? "dark" : "light"))}
          />
        </div>
      </header>

      <div className="flex w-full flex-1 px-4 py-5 sm:px-6 lg:px-8">
        {sidebarOpen && (
          <div onClick={() => setSidebarOpen(false)} className="no-print fixed inset-0 z-40 bg-overlay lg:hidden" />
        )}

        {me && (
          <RoleSidebar
            role={me.role}
            activeKey="PROFILE"
            open={sidebarOpen}
            collapsed={sidebarCollapsed}
            onClose={() => setSidebarOpen(false)}
            onLogout={() => void handleLogout()}
            onFeedback={openFeedback}
            profileHref={`/profil/${me.id}`}
            dashboardLabel={dashboardLabel}
            sectionLabel="Profile"
            ariaLabel={t("Navigasi")}
          />
        )}

        <main className="min-w-0 flex-1 pb-24 lg:pb-0 lg:pl-6">
          {showStudentPerformance && profil && canViewStudentPerformance ? (
            <StudentPerformanceView
              studentId={profil.id}
              onBack={() => {
                setShowStudentPerformance(false);
                router.replace(`/profil/${profil.id}`);
              }}
            />
          ) : (
          <div className="profile-print-area mx-auto w-full max-w-5xl">
            <div className="no-print mb-4 flex items-center justify-between gap-3">
              <Button size="sm" variant="outline" onClick={goBack}>← {t("Kembali")}</Button>
              <Link href={dashboardHref} className="text-xs font-semibold text-accent-text">{t("Dashboard")}</Link>
            </div>
            {loading ? (
              <p className="text-sm text-muted-foreground">{t("Memuat...")}</p>
            ) : error || !profil ? (
              <div className="flex flex-col items-center gap-3 py-10">
                <p className="text-sm text-muted-foreground">{t(error || "Profil tidak ditemukan.")}</p>
              </div>
            ) : (
              <>
                {canViewStudentPerformance && profil && (
                  <Link
                    href={`/profil/${profil.id}?view=performa`}
                    onClick={(event) => {
                      event.preventDefault();
                      setShowStudentPerformance(true);
                      router.replace(`/profil/${profil.id}?view=performa`);
                    }}
                    className="no-print mb-4 inline-flex items-center gap-2 rounded-xl border border-accent/30 bg-accent-subtle px-4 py-3 text-sm font-semibold text-accent-text transition-colors hover:border-accent hover:bg-accent/10"
                  >
                    <span>{t("Lihat")}</span> {t("Performa Akademik")} <span aria-hidden="true">→</span>
                  </Link>
                )}
                <div className="profile-card grid gap-4 lg:grid-cols-[1.12fr_.88fr]">
                  <div className="profile-card-header relative overflow-hidden rounded-[28px] bg-accent p-6 text-white shadow-[0_20px_50px_rgba(48,64,145,0.18)] sm:p-8">
                    <div className="relative flex flex-wrap items-start justify-between gap-2">
                      <span className="rounded-full bg-white/15 px-3 py-1 text-[10px] font-bold uppercase tracking-[.12em] text-white/90 sm:text-[11px] sm:tracking-[.14em]">
                        {t("Profil")} {t(roleLabel[profil.role])}
                      </span>
                      <div className="no-print ml-auto flex flex-nowrap items-center gap-1.5 sm:gap-2">
                        <button
                          type="button"
                          onClick={() => window.print()}
                          title={t("Cetak profil")}
                          className="flex min-h-9 shrink-0 cursor-pointer whitespace-nowrap items-center gap-1 rounded-full bg-white px-2.5 py-1.5 text-[11px] font-semibold leading-none text-[#435ac2] shadow-sm hover:bg-white/90 sm:px-3 sm:text-xs"
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-3.5 w-3.5">
                            <path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                            <path d="M6 14h12v7H6z" />
                          </svg>
                          {t("Cetak")}
                        </button>
                        {profil.isSelf && (
                          <button
                            onClick={() => setShowEdit(true)}
                            className="min-h-9 shrink-0 cursor-pointer whitespace-nowrap rounded-full bg-white px-2.5 py-1.5 text-[11px] font-semibold leading-none text-[#435ac2] hover:bg-white/90 sm:px-3 sm:text-xs"
                          >
                            {t("Edit Profile")}
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="relative mt-16">
                      <div className="h-36 w-36 overflow-hidden rounded-[24px] border border-white/30 bg-white/15 shadow-lg">
                        {profil.fotoProfil ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={profil.fotoProfil} alt={profil.nama} className="h-full w-full object-cover" />
                        ) : (
                              <div className="flex h-full w-full items-center justify-center text-4xl font-bold text-white">
                            {profil.nama.charAt(0)}
                          </div>
                        )}
                      </div>
                      <p className="mt-6 max-w-md break-words text-3xl font-bold tracking-[-.04em] text-white sm:text-4xl">{profil.nama}</p>
                      <p className="mt-2 max-w-sm text-sm leading-6 text-white/75">{t("Profil pengguna Classify untuk informasi akademik dan identitas dasar.")}</p>
                    </div>
                  </div>

                  <div className="profile-card-details rounded-[var(--radius-card)] border border-border bg-surface p-5 sm:p-6">
                    <div className="border-b border-border pb-4">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-[.14em] text-muted-foreground">{t("Ringkasan")}</p>
                        <p className="mt-1 text-lg font-bold text-foreground">{t("Informasi utama")}</p>
                      </div>
                    </div>

                    <div className="mt-5 flex flex-wrap gap-2">
                      {profil.isSelf && <Badge tone="brand">{t("Aktif")}</Badge>}
                      {profil.rombel && <Badge tone="gray">{profil.rombel}</Badge>}
                      <Badge tone="gray">{t(roleLabel[profil.role])}</Badge>
                      <Badge tone={profil.accountStatus === "INACTIVE" ? "red" : "green"}>
                        {t(profil.accountStatus === "INACTIVE" ? "Nonaktif" : "Aktif")}
                      </Badge>
                    </div>

                    <div className="mt-5 grid gap-3 sm:grid-cols-2">
                      {isSiswa && (
                        <div className="profile-info-card w-full min-w-0 rounded-lg border border-border bg-surface-muted p-3.5">
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                            {profil.bolehLihatIdentitas ? t("NIS") : t("Status")}
                          </p>
                          <p className="mt-0.5 text-sm font-bold text-foreground">
                            {profil.bolehLihatIdentitas ? profil.nis ?? "-" : t("Aktif")}
                          </p>
                        </div>
                      )}
                      {isGuru && (
                        <div className="profile-info-card w-full min-w-0 rounded-lg border border-border bg-surface-muted p-3.5">
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                            {profil.bolehLihatIdentitas ? t("NIK") : t("Status")}
                          </p>
                          <p className="mt-0.5 text-sm font-bold text-foreground">
                            {profil.bolehLihatIdentitas ? profil.nik ?? "-" : t("Aktif")}
                          </p>
                        </div>
                      )}

                      <div className="profile-info-card w-full min-w-0 rounded-lg border border-border bg-surface-muted p-3.5">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{t("Peran")}</p>
                        <p className="mt-0.5 text-sm font-bold text-foreground">{t(roleLabel[profil.role])}</p>
                      </div>

                      {isSiswa && (
                        <div className="profile-info-card w-full min-w-0 rounded-lg border border-border bg-surface-muted p-3.5 sm:col-span-2">
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{t("Jurusan")}</p>
                          <p className="mt-0.5 text-sm font-bold text-foreground">{profil.jurusan ?? "-"}</p>
                        </div>
                      )}
                      {isGuru && (
                        <div className="profile-info-card w-full min-w-0 rounded-lg border border-border bg-surface-muted p-3.5 sm:col-span-2">
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{t("Mapel")}</p>
                          <p className="mt-0.5 text-sm font-bold text-foreground">
                            {profil.mapel.length > 0 ? profil.mapel.join(", ") : "-"}
                          </p>
                        </div>
                      )}

                      <div className="profile-info-card w-full min-w-0 rounded-lg border border-border bg-surface-muted p-3.5 sm:col-span-2">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{t("Jenis Kelamin")}</p>
                        <p className="mt-0.5 text-sm font-bold text-foreground">
                          {profil.jenisKelamin ? t(profil.jenisKelamin) : "-"}
                        </p>
                      </div>

                      <div className="profile-info-card w-full min-w-0 rounded-lg border border-border bg-surface-muted p-3.5 sm:col-span-2">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{t("Deskripsi")}</p>
                        <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{profil.deskripsi || "-"}</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="print-only-card">
                  <div className="print-card-identity">
                    <span className="print-card-label">CLASSIFY · {t("Profil").toUpperCase()} {t(roleLabel[profil.role]).toUpperCase()}</span>
                    <div className="print-card-photo">
                      {profil.fotoProfil ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={profil.fotoProfil} alt={profil.nama} />
                      ) : (
                        <span>{profil.nama.charAt(0)}</span>
                      )}
                    </div>
                  </div>
                  <div className="print-card-information">
                    <div className="print-card-heading">
                      <p className="print-card-eyebrow">{t("KARTU PROFIL")}</p>
                      <p className="print-card-title">{profil.nama}</p>
                    </div>
                    <div className="print-card-fields">
                      <div>
                        <span>{t(isSiswa ? "NIS" : "NIK")}</span>
                        <strong>{isSiswa ? profil.nis ?? "-" : profil.nik ?? "-"}</strong>
                      </div>
                      <div>
                        <span>{t("Status")}</span>
                        <strong>{t(roleLabel[profil.role])}</strong>
                      </div>
                      <div>
                        <span>{t(isSiswa ? "Jurusan" : "Mata Pelajaran")}</span>
                        <strong>{isSiswa ? profil.jurusan ?? "-" : profil.mapel.join(", ") || "-"}</strong>
                      </div>
                      <div>
                        <span>{t("Jenis Kelamin")}</span>
                        <strong>{profil.jenisKelamin ? t(profil.jenisKelamin) : "-"}</strong>
                      </div>
                    </div>
                    <div className="print-card-description">
                      <span>{t("Deskripsi")}</span>
                      <strong>{profil.deskripsi || "-"}</strong>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
          )}
        </main>
      </div>

      {profil?.isSelf && (
        <ModalEditProfil
          open={showEdit}
          onClose={() => setShowEdit(false)}
          onSuccess={loadProfil}
          userId={profil.id}
          initialNama={profil.nama}
          initialFoto={profil.fotoProfil}
          initialDeskripsi={profil.deskripsi}
        />
      )}
      <FeedbackDialog open={showFeedback} onClose={() => setShowFeedback(false)} />

      <footer className="no-print mt-10 border-t border-border bg-surface">
        <p className="px-4 py-5 text-center text-xs text-muted-foreground sm:px-6">© 2026 Classify. {t("Sistem pembelajaran yang lebih terarah.")}</p>
      </footer>
    </div>
  );
}
