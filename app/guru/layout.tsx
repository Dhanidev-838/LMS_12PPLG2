"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { useAdminTheme } from "@/lib/use-admin-theme";
import ThemeToggle from "@/components/shared/theme-toggle";
import { useLanguage } from "@/lib/i18n";
import { showAlert } from "@/lib/dialog";
import RoleSidebar from "@/components/RoleSidebar";
import FeedbackDialog from "@/components/FeedbackDialog";

export default function GuruLayout({ children }: { children: React.ReactNode }) {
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
    await fetch("/api/auth", { method: "DELETE" });
    router.push("/login");
    router.refresh();
  }

  async function handleReturnToSuperAdmin() {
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

  function toggleSidebar() {
    if (window.innerWidth >= 1024) {
      setSidebarCollapsed((value) => !value);
      return;
    }
    setSidebarOpen((value) => !value);
  }

  const activeKey = pathname === "/guru"
    ? "DASHBOARD"
    : pathname.startsWith("/guru/kelas")
      ? "KELAS"
      : pathname.startsWith("/guru/asesmen")
        ? "ASESMEN"
        : pathname.startsWith("/guru/tugas")
          ? "TUGAS"
          : pathname.startsWith("/guru/materi")
            ? "MATERI"
            : pathname.startsWith("/guru/performa-akademik")
              ? "PERFORMA"
              : "DASHBOARD";

  return (
    <div data-admin-theme={theme} className="admin-shell flex min-h-screen flex-col bg-background text-foreground">
      <header className="sticky top-0 z-40 flex h-[68px] items-center justify-between border-b border-border bg-surface px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <button
            onClick={toggleSidebar}
            aria-label={t("Toggle sidebar")}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-surface-muted"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <div className="relative h-8 w-8 flex-shrink-0">
            <Image src="/Logo1.png" alt="Classify" fill sizes="32px" className="rounded-[9px] object-contain" />
          </div>
          <span className="text-[17px] font-bold tracking-[-.04em] text-foreground">Classify</span>
        </div>

        <div className="flex items-center gap-3">
          <ThemeToggle
            theme={theme}
            onToggle={() => setTheme((value) => (value === "light" ? "dark" : "light"))}
          />
          {me && <Link href={`/profil/${me.id}`} className="hidden text-right sm:block"><span className="block text-sm font-semibold text-foreground">{me.nama}</span><span className="block text-xs text-muted-foreground">{t("Guru")}</span></Link>}
        </div>
      </header>

      <div className="flex w-full flex-1 px-4 py-5 sm:px-6 lg:px-8">
        {sidebarOpen && (
          <div onClick={() => setSidebarOpen(false)} className="fixed inset-0 z-40 bg-overlay lg:hidden" />
        )}

        <RoleSidebar
          role="GURU"
          activeKey={activeKey}
          open={sidebarOpen}
          collapsed={sidebarCollapsed}
          onClose={() => setSidebarOpen(false)}
          onLogout={() => void handleLogout()}
          onFeedback={() => setShowFeedback(true)}
          isImpersonating={Boolean(me?.isImpersonating)}
          onReturnToSuperAdmin={() => void handleReturnToSuperAdmin()}
          profileHref={me ? `/profil/${me.id}` : "#"}
          dashboardLabel="Dashboard Guru"
          ariaLabel={t("Navigasi guru")}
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

        [data-admin-theme="dark"] header,
        [data-admin-theme="dark"] .border:not([class~="border-[#6B85F6]"]),
        [data-admin-theme="dark"] [class~="border-[#e1e5ed]"],
        [data-admin-theme="dark"] [class~="border-[#dfe4ef]"],
        [data-admin-theme="dark"] [class~="border-[#e6e9f0]"],
        [data-admin-theme="dark"] [class~="border-[#edf0f5]"],
        [data-admin-theme="dark"] [class~="border-[#E2E8F0]"],
        [data-admin-theme="dark"] [class~="border-[#F1F5F9]"] { border-color: var(--border) !important; }
        [data-admin-theme="dark"] .divide-y > :not([hidden]) ~ :not([hidden]) { border-color: var(--border) !important; }

        [data-admin-theme="dark"] .attachment-item {
          background-color: var(--surface) !important;
          border-color: var(--border) !important;
        }

        [data-admin-theme="dark"] .attachment-title,
        [data-admin-theme="dark"] .attachment-meta,
        [data-admin-theme="dark"] .attachment-action {
          color: var(--foreground) !important;
        }

        [data-admin-theme="dark"] .attachment-meta {
          color: #dbe5ff !important;
        }

        [data-admin-theme="dark"] .attachment-action {
          color: #cfe0ff !important;
        }

        [data-admin-theme="dark"] :is(
          [class*="text-[#111827]" i], [class*="text-[#182033]" i], [class*="text-[#374151]" i],
          [class~="text-gray-900"], [class~="text-gray-800"], [class~="text-gray-700"]
        ) { color: var(--foreground) !important; }

        [data-admin-theme="dark"] :is(
          [class*="text-[#64748B]" i], [class*="text-[#6B7280]" i], [class*="text-[#94A3B8]" i],
          [class*="text-[#9CA3AF]" i], [class*="text-[#748096]" i], [class*="text-[#435064]" i],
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
