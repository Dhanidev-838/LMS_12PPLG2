"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import ThemeToggle from "@/components/shared/theme-toggle";
import { useAdminTheme } from "@/lib/use-admin-theme";
import { useLanguage } from "@/lib/i18n";
import RoleSidebar from "@/components/RoleSidebar";

export default function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useLanguage();
  const [theme, setTheme] = useAdminTheme();
  const [name, setName] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    fetch("/api/me")
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Gagal memuat profil.");
        setName(result.data?.nama ?? "");
      })
      .catch((error: unknown) => {
        console.error("Gagal memuat profil Super Admin:", error);
      });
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

  function toggleSidebar() {
    if (window.innerWidth >= 1024) {
      setSidebarCollapsed((value) => !value);
      return;
    }
    setSidebarOpen((value) => !value);
  }

  const activeKey = pathname.startsWith("/super-admin/kelas")
    ? "KELAS"
    : pathname.startsWith("/super-admin/materi")
      ? "MATERI"
      : pathname.startsWith("/super-admin/asesmen")
        ? "ASESMEN"
        : pathname.startsWith("/super-admin/tugas")
          ? "TUGAS"
          : pathname === "/super-admin/performa-akademik"
            ? "PERFORMA"
            : "DASHBOARD";

  if (pathname === "/super-admin") return children;

  return (
    <div data-admin-theme={theme} className="admin-shell flex min-h-screen flex-col bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-surface">
        <div className="flex h-[68px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label={t("Toggle sidebar")}
              aria-expanded={sidebarOpen}
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-surface-muted"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <Link href="/super-admin" className="flex items-center gap-2 text-foreground">
              <Image src="/Logo1.png" alt="Classify" width={32} height={32} className="rounded-[9px] object-contain" />
              <span className="text-[17px] font-bold tracking-[-.04em]">Classify</span>
            </Link>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => router.push("/super-admin?tab=MASUKAN")}
              aria-label={t("Lihat Masukan")}
              title={t("Lihat Masukan")}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-surface-muted"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
                <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
              </svg>
            </button>
            <ThemeToggle theme={theme} onToggle={() => setTheme((value) => (value === "light" ? "dark" : "light"))} />
            {name && (
              <div className="hidden text-right sm:block">
                <p className="text-sm font-semibold text-foreground">{name}</p>
                <p className="text-xs text-muted-foreground">{t("SUPER ADMIN")}</p>
              </div>
            )}
          </div>
        </div>
      </header>
      <div className="flex w-full flex-1 px-4 py-5 sm:px-6 lg:px-8">
        {sidebarOpen && (
          <div onClick={() => setSidebarOpen(false)} className="fixed inset-0 z-40 bg-overlay lg:hidden" />
        )}
        <RoleSidebar
          role="SUPER_ADMIN"
          activeKey={activeKey}
          open={sidebarOpen}
          collapsed={sidebarCollapsed}
          onClose={() => setSidebarOpen(false)}
          onLogout={() => void handleLogout()}
          onFeedback={() => router.push("/super-admin?tab=MASUKAN")}
          dashboardLabel="Dashboard Super Admin"
          ariaLabel={t("Navigasi Super Admin")}
        />
        <main className="min-w-0 flex-1 lg:pl-6">{children}</main>
      </div>
      <footer className="border-t border-border bg-surface px-4 py-5 text-center text-xs text-muted-foreground sm:px-6">
        © 2026 Classify. {t("Sistem pembelajaran yang lebih terarah.")}
      </footer>
      <style jsx global>{`
        .admin-shell[data-admin-theme="dark"] { color-scheme: dark; background: var(--background) !important; color: var(--foreground); }
        .admin-shell[data-admin-theme="dark"] header,
        .admin-shell[data-admin-theme="dark"] .bg-white,
        .admin-shell[data-admin-theme="dark"] aside > div { background-color: var(--surface) !important; }
        .admin-shell[data-admin-theme="dark"] :is(
          [class~="bg-[#f6f7fb]"], [class~="bg-[#f7f8fd]"], [class~="bg-[#f8f9fc]"],
          [class~="bg-[#F9FAFB]"], [class~="bg-[#F8FAFC]"], [class~="bg-gray-50"], [class~="bg-slate-50"]
        ) { background-color: var(--background) !important; }
        .admin-shell[data-admin-theme="dark"] :is(
          [class~="bg-[#F3F4F6]"], [class~="bg-[#eef1f8]"], [class~="bg-gray-100"], [class~="bg-slate-100"]
        ) { background-color: var(--surface-muted) !important; }
        .admin-shell[data-admin-theme="dark"] :is(
          [class~="bg-[#eef2ff]"], [class~="bg-[#EEF2FF]"], [class~="bg-indigo-50"]
        ) { background-color: var(--accent-subtle) !important; }
        .admin-shell[data-admin-theme="dark"] :is(
          .border, [class~="border-[#e1e5ed]"], [class~="border-[#dfe4ef]"],
          [class~="border-[#e6e9f0]"], [class~="border-[#edf0f5]"], [class~="border-[#e5e8ef]"]
        ):not([class~="border-[#6B85F6]"]) { border-color: var(--border) !important; }
        .admin-shell[data-admin-theme="dark"] :is(
          [class~="border-[#c7d2fe]"], [class~="border-indigo-200"]
        ) { border-color: #34415d !important; }
        .admin-shell[data-admin-theme="dark"] .divide-y > :not([hidden]) ~ :not([hidden]),
        .admin-shell[data-admin-theme="dark"] .divide-x > :not([hidden]) ~ :not([hidden]) { border-color: var(--border) !important; }
        .admin-shell[data-admin-theme="dark"] :is(
          [class*="text-[#111827]" i], [class*="text-[#182033]" i], [class*="text-[#0F172A]" i],
          [class*="text-[#1E293B]" i], [class*="text-[#1F2937]" i], [class*="text-[#334155]" i],
          [class*="text-[#374151]" i], [class~="text-gray-900"], [class~="text-gray-800"],
          [class~="text-gray-700"], [class~="text-slate-900"], [class~="text-slate-800"], [class~="text-slate-700"]
        ) { color: var(--foreground) !important; }
        .admin-shell[data-admin-theme="dark"] :is(
          [class*="text-[#64748B]" i], [class*="text-[#6B7280]" i], [class*="text-[#94A3B8]" i],
          [class*="text-[#9CA3AF]" i], [class*="text-[#475569]" i], [class*="text-[#4B5563]" i],
          [class*="text-[#748096]" i], [class*="text-[#707b8d]" i], [class*="text-[#435064]" i],
          [class*="text-[#536076]" i], [class*="text-[#4f5b70]" i], [class*="text-[#8290a3]" i],
          [class~="text-gray-600"], [class~="text-gray-500"], [class~="text-gray-400"],
          [class~="text-slate-600"], [class~="text-slate-500"], [class~="text-slate-400"]
        ) { color: var(--muted-foreground) !important; }
        .admin-shell[data-admin-theme="dark"] [class*="hover:bg-"]:hover:not([class~="hover:bg-[#5974ed]"]):not([class~="hover:bg-red-50"]) {
          background-color: rgba(107, 133, 246, .14) !important;
        }
        .admin-shell[data-admin-theme="dark"] input:not([type="checkbox"]):not([type="radio"]):not([type="file"]),
        .admin-shell[data-admin-theme="dark"] select,
        .admin-shell[data-admin-theme="dark"] textarea {
          background-color: var(--surface) !important; border-color: var(--border) !important; color: var(--foreground) !important;
        }
        .admin-shell[data-admin-theme="dark"] input::placeholder,
        .admin-shell[data-admin-theme="dark"] textarea::placeholder { color: var(--muted-foreground) !important; }
        .admin-shell[data-admin-theme="dark"] option { background-color: var(--surface); color: var(--foreground); }
        .admin-shell[data-admin-theme="dark"] main table thead { background-color: var(--surface-muted) !important; }
        .admin-shell[data-admin-theme="dark"] main table tbody td { color: var(--muted-foreground); }
        .admin-shell[data-admin-theme="dark"] [class~="bg-red-50"] { background-color: rgba(239, 68, 68, .12) !important; }
        .admin-shell[data-admin-theme="dark"] [class~="border-red-100"] { border-color: rgba(239, 68, 68, .35) !important; }
        .admin-shell[data-admin-theme="dark"] :is([class~="text-red-700"], [class~="text-red-600"]) { color: #fca5a5 !important; }
      `}</style>
    </div>
  );
}
