// app/siswa/layout.tsx
"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Image from "next/image";
import { showAlert, showConfirm } from "@/lib/dialog";
import { useAdminTheme } from "@/lib/use-admin-theme";
import ThemeToggle from "@/components/shared/theme-toggle";
import { useLanguage } from "@/lib/i18n";
import RoleSidebar from "@/components/RoleSidebar";
import FeedbackDialog from "@/components/FeedbackDialog";


export default function SiswaLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useLanguage();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [theme, setTheme] = useAdminTheme();
  const [me, setMe] = useState<{ id: string; nama: string; role: string; fotoProfil: string | null; isImpersonating: boolean } | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);

  useEffect(() => {
    fetch("/api/me")
      .then((res) => res.json())
      .then((data) => setMe(data.data ? { ...data.data, isImpersonating: Boolean(data.isImpersonating) } : null))
      .catch(() => {});
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-admin-theme", theme);
    return () => document.documentElement.removeAttribute("data-admin-theme");
  }, [theme]);

  async function handleLogout() {
    if (isAssessmentPage()) {
      const lanjut = await showConfirm(t("Kamu sedang mengerjakan asesmen. Keluar dari asesmen?"));
      if (!lanjut) return;
      await reportAssessmentExit();
    }
    await fetch("/api/auth", { method: "DELETE" });
    router.push("/login");
    router.refresh();
  }

  async function handleReturnToSuperAdmin() {
    if (isAssessmentPage()) {
      const lanjut = await showConfirm(t("Kamu sedang mengerjakan asesmen. Keluar dari asesmen?"));
      if (!lanjut) return;
      await reportAssessmentExit();
    }

    try {
      const response = await fetch("/api/super-admin/stop-impersonate", { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Gagal kembali ke Super Admin.");
      router.push(result.redirectTo);
      router.refresh();
    } catch (error) {
      await showAlert(error instanceof Error ? error.message : "Gagal kembali ke Super Admin.");
    }
  }

  function isAssessmentPage() {
    return pathname.startsWith("/siswa/asesmen/");
  }

  async function reportAssessmentExit() {
    const match = pathname.match(/^\/siswa\/asesmen\/([^/]+)/);
    if (!match) return;
    await fetch(`/api/asesmen/${encodeURIComponent(match[1])}/pelanggaran`, { method: "POST" });
  }

  async function handleNavClick(event: React.MouseEvent<HTMLAnchorElement>, href: string) {
    if (!isAssessmentPage() || href.startsWith("/siswa/asesmen/")) return;
    event.preventDefault();
    const lanjut = await showConfirm(t("Kamu sedang mengerjakan asesmen. Keluar dari asesmen?"));
    if (!lanjut) return;
    await reportAssessmentExit();
    router.push(href);
  }

  function toggleSidebar() {
    if (isAssessmentPage() && !sidebarOpen && !sidebarCollapsed) {
      window.dispatchEvent(new Event("assessment-exit-request"));
    }
    if (window.innerWidth >= 1024) {
      setSidebarCollapsed((value) => !value);
      return;
    }
    setSidebarOpen((value) => !value);
  }

  const activeKey = pathname === "/siswa"
    ? "DASHBOARD"
    : pathname.startsWith("/siswa/kelas")
      ? "KELAS"
      : pathname.startsWith("/siswa/asesmen")
        ? "ASESMEN"
        : pathname.startsWith("/siswa/tugas")
          ? "TUGAS"
          : pathname.startsWith("/siswa/materi")
            ? "MATERI"
            : pathname.startsWith("/siswa/performa-akademik")
              ? "PERFORMA"
              : "DASHBOARD";

  return (
    <div data-admin-theme={theme} className="admin-shell flex min-h-screen flex-col bg-background" style={{ fontFamily: "Inter, sans-serif" }}>
      <header className="sticky top-0 z-40 flex h-[68px] items-center justify-between border-b border-border bg-surface px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            onClick={toggleSidebar}
            aria-label={t("Toggle sidebar")}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-[var(--radius-control)] border border-border bg-surface text-muted-foreground transition-colors hover:border-border hover:bg-surface-muted"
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
          <ThemeToggle
            theme={theme}
            onToggle={() => setTheme((value) => (value === "light" ? "dark" : "light"))}
          />
          {me && <span className="hidden text-sm font-semibold text-foreground sm:block">{me.nama}</span>}
        </div>
      </header>

      <div className="flex w-full flex-1 px-4 py-5 sm:px-6 lg:px-8">
        {sidebarOpen && (
          <div onClick={() => setSidebarOpen(false)} className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[1px] lg:hidden" />
        )}

        <RoleSidebar
          role="SISWA"
          activeKey={activeKey}
          open={sidebarOpen}
          collapsed={sidebarCollapsed}
          onClose={() => setSidebarOpen(false)}
          onLogout={() => void handleLogout()}
          onFeedback={() => setShowFeedback(true)}
          isImpersonating={Boolean(me?.isImpersonating)}
          onReturnToSuperAdmin={() => void handleReturnToSuperAdmin()}
          onLinkClick={(event, href) => void handleNavClick(event, href)}
          profileHref={me ? `/profil/${me.id}` : "#"}
          dashboardLabel="Dashboard Siswa"
          ariaLabel={t("Navigasi siswa")}
        />
        <FeedbackDialog open={showFeedback} onClose={() => setShowFeedback(false)} />

        <main className="min-w-0 flex-1 lg:pl-6">
          <div className="mx-auto w-full max-w-5xl">{children}</div>
        </main>
      </div>
      <footer className="border-t border-border bg-surface px-4 py-5 pb-24 text-center text-xs text-muted-foreground sm:px-6 lg:pb-5">
        © 2026 Classify. {t("Sistem pembelajaran yang lebih terarah.")}
      </footer>

      <style jsx global>{`
        [data-admin-theme="dark"] { color-scheme: dark; }
        .admin-shell[data-admin-theme="dark"] { background: var(--background) !important; color: var(--foreground); }

        [data-admin-theme="dark"] header,
        [data-admin-theme="dark"] .bg-white { background-color: var(--surface) !important; }
        [data-admin-theme="dark"] [class~="bg-[#f6f7fb]"],
        [data-admin-theme="dark"] [class~="bg-[#F9FAFB]"],
        [data-admin-theme="dark"] [class~="bg-[#F8FAFC]"],
        [data-admin-theme="dark"] [class~="bg-gray-50"],
        [data-admin-theme="dark"] [class~="bg-slate-50"] { background-color: var(--background) !important; }
        [data-admin-theme="dark"] [class~="bg-gray-100"],
        [data-admin-theme="dark"] [class~="bg-slate-100"] { background-color: var(--surface-muted) !important; }
        [data-admin-theme="dark"] [class~="bg-[#E5E7EB]"] { background-color: var(--border) !important; }
        [data-admin-theme="dark"] [class~="bg-[#FFF7ED]"] { background-color: rgba(245,158,11,.12) !important; }
        [data-admin-theme="dark"] [class~="bg-[#F0FDF4]"] { background-color: rgba(34,197,94,.12) !important; }

        [data-admin-theme="dark"] header,
        [data-admin-theme="dark"] .border:not([class~="border-[#6B85F6]"]):not([class~="border-accent"]):not([class~="border-danger"]),
        [data-admin-theme="dark"] [class~="border-[#e1e5ed]"],
        [data-admin-theme="dark"] [class~="border-[#dfe4ef]"],
        [data-admin-theme="dark"] [class~="border-[#e6e9f0]"],
        [data-admin-theme="dark"] [class~="border-[#edf0f5]"],
        [data-admin-theme="dark"] [class~="border-[#E2E8F0]"],
        [data-admin-theme="dark"] [class~="border-[#CBD5E1]"],
        [data-admin-theme="dark"] [class~="border-[#F1F5F9]"] { border-color: var(--border) !important; }
        [data-admin-theme="dark"] .divide-y > :not([hidden]) ~ :not([hidden]) { border-color: var(--border) !important; }

        [data-admin-theme="dark"] .student-card,
        [data-admin-theme="dark"] .student-list-row,
        [data-admin-theme="dark"] .student-announce-item,
        [data-admin-theme="dark"] .student-upload-box,
        [data-admin-theme="dark"] .student-upload-label,
        [data-admin-theme="dark"] .student-upload-input,
        [data-admin-theme="dark"] .student-stat-card:not([class~="bg-accent-subtle"]),
        [data-admin-theme="dark"] .student-performance-row,
        [data-admin-theme="dark"] .attachment-item {
          background-color: var(--surface) !important;
          border-color: var(--border) !important;
        }

        [data-admin-theme="dark"] .student-card,
        [data-admin-theme="dark"] .student-list-row,
        [data-admin-theme="dark"] .student-announce-item,
        [data-admin-theme="dark"] .student-upload-box,
        [data-admin-theme="dark"] .student-upload-label,
        [data-admin-theme="dark"] .student-upload-input,
        [data-admin-theme="dark"] .student-stat-card,
        [data-admin-theme="dark"] .student-performance-row,
        [data-admin-theme="dark"] .student-performance-title,
        [data-admin-theme="dark"] .student-performance-subtitle,
        [data-admin-theme="dark"] .attachment-title,
        [data-admin-theme="dark"] .attachment-meta,
        [data-admin-theme="dark"] .attachment-action {
          color: var(--foreground) !important;
        }

        [data-admin-theme="dark"] .student-card .text-[#182033],
        [data-admin-theme="dark"] .student-card .text-[#111827],
        [data-admin-theme="dark"] .student-card .text-[#374151],
        [data-admin-theme="dark"] .student-list-row .text-[#182033],
        [data-admin-theme="dark"] .student-announce-item .text-[#182033],
        [data-admin-theme="dark"] .student-upload-box p,
        [data-admin-theme="dark"] .student-upload-label {
          color: #f3f8ff !important;
        }

        [data-admin-theme="dark"] .student-card .text-[#435064],
        [data-admin-theme="dark"] .student-card .text-[#64748B],
        [data-admin-theme="dark"] .student-card .text-[#94A3B8],
        [data-admin-theme="dark"] .student-list-row .text-[#64748B],
        [data-admin-theme="dark"] .student-announce-item .text-[#64748B],
        [data-admin-theme="dark"] .student-upload-box .text-[#94A3B8],
        [data-admin-theme="dark"] .student-upload-input::placeholder,
        [data-admin-theme="dark"] .student-performance-subtitle,
        [data-admin-theme="dark"] .attachment-meta {
          color: #cbd5e1 !important;
        }

        [data-admin-theme="dark"] .attachment-action {
          color: #bcd0ff !important;
        }

        [data-admin-theme="dark"] .badge-green {
          background-color: rgba(34, 197, 94, 0.18) !important;
          color: #d9ffe6 !important;
          border: 1px solid rgba(134, 239, 172, 0.38) !important;
        }

        [data-admin-theme="dark"] .badge-amber {
          background-color: rgba(245, 158, 11, 0.18) !important;
          color: #fff1bf !important;
          border: 1px solid rgba(253, 224, 71, 0.34) !important;
        }

        [data-admin-theme="dark"] .badge-red {
          background-color: rgba(239, 68, 68, 0.18) !important;
          color: #fecaca !important;
          border: 1px solid rgba(252, 165, 165, 0.32) !important;
        }

        [data-admin-theme="dark"] .badge-brand {
          background-color: rgba(107, 133, 246, 0.18) !important;
          color: #dfe9ff !important;
          border: 1px solid rgba(147, 197, 253, 0.28) !important;
        }

        [data-admin-theme="dark"] .badge-gray {
          background-color: rgba(148, 163, 184, 0.18) !important;
          color: #edf3ff !important;
          border: 1px solid rgba(148, 163, 184, 0.28) !important;
        }

        [data-admin-theme="dark"] :is(
          [class*="text-[#111827]" i], [class*="text-[#182033]" i], [class*="text-[#374151]" i],
          [class~="text-gray-900"], [class~="text-gray-800"], [class~="text-gray-700"]
        ) { color: var(--foreground) !important; }

        [data-admin-theme="dark"] :is(
          [class*="text-[#64748B]" i], [class*="text-[#6B7280]" i], [class*="text-[#94A3B8]" i],
          [class*="text-[#9CA3AF]" i], [class*="text-[#748096]" i], [class*="text-[#435064]" i],
          [class*="text-[#475569]" i],
          [class~="text-gray-600"], [class~="text-gray-500"], [class~="text-gray-400"]
        ) { color: var(--muted-foreground) !important; }

        [data-admin-theme="dark"] [class*="hover:bg-"]:hover:not([class~="hover:bg-red-50"]) {
          background-color: rgba(107, 133, 246, .14) !important;
        }
        [data-admin-theme="dark"] [class~="hover:bg-red-50"]:hover { background-color: rgba(239, 68, 68, .14) !important; }

        [data-admin-theme="dark"] input,
        [data-admin-theme="dark"] select { background-color: var(--surface) !important; border-color: var(--border) !important; color: var(--foreground) !important; }
        [data-admin-theme="dark"] option { background-color: var(--surface); color: var(--foreground); }

        [data-admin-theme="dark"] footer { background: var(--surface) !important; border-color: var(--border) !important; }
      `}</style>
    </div>
  );
}
