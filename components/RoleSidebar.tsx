"use client";

import Link from "next/link";
import Button from "@/components/ui/Button";
import LanguageSelector from "@/components/LanguageSelector";
import { useLanguage } from "@/lib/i18n";
import MobileBottomNav from "@/components/MobileBottomNav";

export type RoleSidebarRole = "ADMIN" | "SUPER_ADMIN" | "KEPSEK" | "KURIKULUM" | "GURU" | "SISWA";
export type RoleSidebarKey =
  | "DASHBOARD"
  | "KELAS"
  | "ROMBEL"
  | "AKUN"
  | "MAPEL"
  | "LAPORAN"
  | "PERFORMA"
  | "ASESMEN"
  | "TUGAS"
  | "MATERI"
  | "PROFILE";

interface RoleSidebarProps {
  role: RoleSidebarRole;
  activeKey?: RoleSidebarKey;
  open: boolean;
  collapsed: boolean;
  onClose: () => void;
  onLogout: () => void;
  onFeedback?: () => void;
  onNavigate?: (key: RoleSidebarKey) => void;
  onLinkClick?: (event: React.MouseEvent<HTMLAnchorElement>, href: string) => void;
  profileHref?: string;
  dashboardLabel?: string;
  sectionLabel?: string;
  ariaLabel?: string;
  isImpersonating?: boolean;
  onReturnToSuperAdmin?: () => void;
}

interface NavItem {
  key: RoleSidebarKey;
  label: string;
  href: string;
  mobileSecondary?: boolean;
  mobileOnly?: boolean;
}

const ICON_PATHS: Record<RoleSidebarKey, React.ReactNode> = {
  DASHBOARD: <path d="M4 13h6V4H4v9Zm0 7h6v-4H4v4Zm10 0h6v-9h-6v9Zm0-16v4h6V4h-6Z" />,
  KELAS: <path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6" />,
  ROMBEL: <path d="M4 5h16M4 12h16M4 19h16M8 5v14m8-14v14" />,
  AKUN: <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m16 0v-2a4 4 0 0 0-3-3.87M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7-7.87a4 4 0 0 1 0 7.75" />,
  MAPEL: <path d="M4 5h16v14H4zM8 9h8M8 13h5" />,
  LAPORAN: <path d="M6 2h9l5 5v15H6V2Zm9 0v5h5M9 13h6M9 17h4" />,
  PERFORMA: <path d="M4 19V5M4 19h17M8 16v-4M13 16V8M18 16V4" />,
  ASESMEN: <path d="M12 2l3 6 6.5.9-4.7 4.6L18 20l-6-3.4L6 20l1.2-6.5L2.5 8.9 9 8l3-6Z" />,
  TUGAS: <path d="M9 3h6l1 3H8l1-3ZM6 6h12v15H6zM9 11h6M9 15h6" />,
  MATERI: <path d="M6 3h8l4 4v14H6zM14 3v5h5M9 13h6M9 17h6" />,
  PROFILE: <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" />,
};

function configForRole(role: RoleSidebarRole, profileHref: string): NavItem[] {
  if (role === "ADMIN" || role === "SUPER_ADMIN") {
    const base = role === "ADMIN" ? "/admin" : "/super-admin";
    return [
      { key: "PROFILE", label: `Profile ${role === "ADMIN" ? "Admin" : "Super Admin"}`, href: profileHref, mobileOnly: true },
      { key: "DASHBOARD", label: "Dashboard", href: `${base}?tab=DASHBOARD` },
      { key: "KELAS", label: "Buat Kelas", href: `${base}?tab=KELAS` },
      ...(role === "SUPER_ADMIN" ? [{ key: "ROMBEL" as const, label: "Kelas & Rombel", href: `${base}?tab=ROMBEL` }] : []),
      { key: "AKUN", label: "Daftar Akun", href: `${base}?tab=AKUN` },
      { key: "MAPEL", label: "Mata Pelajaran", href: `${base}?tab=MAPEL` },
      { key: "LAPORAN", label: "Laporan", href: `${base}?tab=LAPORAN`, mobileSecondary: true },
      { key: "PERFORMA", label: "Performa Akademik", href: `${base}?tab=PERFORMA` },
    ];
  }
  if (role === "KEPSEK" || role === "KURIKULUM") {
    const base = role === "KEPSEK" ? "/kepsek" : "/kurikulum";
    return [
      { key: "PROFILE", label: `Profile ${role === "KEPSEK" ? "Kepsek" : "Kurikulum"}`, href: profileHref, mobileOnly: true },
      { key: "DASHBOARD", label: "Dashboard", href: base },
      { key: "KELAS", label: "Kelas", href: `${base}?tab=KELAS` },
      { key: "AKUN", label: "Daftar Akun", href: `${base}?tab=AKUN` },
      { key: "MAPEL", label: "Mata Pelajaran", href: `${base}?tab=MAPEL`, mobileSecondary: true },
      { key: "ASESMEN", label: "Asesmen", href: `${base}?tab=ASESMEN` },
      { key: "PERFORMA", label: "Performa Akademik", href: `${base}?tab=PERFORMA` },
    ];
  }
  const base = role === "GURU" ? "/guru" : "/siswa";
  return [
    { key: "DASHBOARD", label: "Dashboard", href: base },
    { key: "KELAS", label: "Kelas", href: `${base}/kelas` },
    { key: "ASESMEN", label: "Asesmen", href: `${base}/asesmen` },
    { key: "TUGAS", label: "Tugas", href: `${base}/tugas` },
    { key: "MATERI", label: "Materi", href: `${base}/materi` },
    { key: "PERFORMA", label: "Performa Akademik", href: `${base}/performa-akademik`, mobileSecondary: true },
    { key: "PROFILE", label: "Profile", href: profileHref, mobileSecondary: true },
  ];
}

function Icon({ item }: { item: RoleSidebarKey }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px] flex-shrink-0">
      {ICON_PATHS[item]}
    </svg>
  );
}

export default function RoleSidebar({
  role,
  activeKey,
  open,
  collapsed,
  onClose,
  onLogout,
  onFeedback,
  onNavigate,
  onLinkClick,
  profileHref = "#",
  dashboardLabel,
  sectionLabel,
  ariaLabel,
  isImpersonating = false,
  onReturnToSuperAdmin,
}: RoleSidebarProps) {
  const { t } = useLanguage();
  const items = configForRole(role, profileHref).filter((item) => item.key !== "PROFILE" || profileHref !== "#");
  const feedbackLabel = role === "ADMIN" || role === "SUPER_ADMIN" ? "Lihat Masukan" : "Kirim Masukan";
  const learningItems = role === "SUPER_ADMIN"
    ? [
        { key: "MATERI" as const, label: "Materi", href: "/super-admin/materi", mobileSecondary: true },
        { key: "ASESMEN" as const, label: "Asesmen", href: "/super-admin/asesmen", mobileSecondary: true },
        { key: "TUGAS" as const, label: "Tugas", href: "/super-admin/tugas", mobileSecondary: true },
      ]
    : [];

  function renderItem(item: NavItem) {
    const active = activeKey === item.key;
    const content = (
      <>
        <Icon item={item.key} />
        <span>{t(item.label)}</span>
      </>
    );
    const visibility = item.mobileOnly ? "flex lg:hidden" : item.mobileSecondary ? "flex" : "hidden lg:flex";
    const className = `${visibility} w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition-colors hover:bg-surface-muted ${active ? "bg-surface-muted text-accent-text shadow-[inset_3px_0_0_var(--accent)]" : "text-muted-foreground"}`;

    if (onNavigate && item.key !== "PROFILE") {
      return (
        <button key={item.key} type="button" title={t(item.label)} onClick={() => { onNavigate(item.key); onClose(); }} className={className}>
          {content}
        </button>
      );
    }
    return (
      <Link
        key={item.key}
        href={item.href}
        onClick={(event) => {
          onLinkClick?.(event, item.href);
          if (!event.defaultPrevented) onClose();
        }}
        aria-current={active ? "page" : undefined}
        title={t(item.label)}
        className={className}
      >
        {content}
      </Link>
    );
  }

  return (
    <>
    <aside
      aria-label={ariaLabel ?? t("Navigasi")}
      className={`fixed inset-y-0 left-0 z-50 w-[min(88vw,22.5rem)] shrink-0 overflow-x-hidden overflow-y-auto bg-background p-0 shadow-lg transition-[transform,width,padding] duration-300 ease-out ${open ? "visible translate-x-0" : "invisible -translate-x-full"} lg:sticky lg:top-[88px] lg:z-0 lg:h-[calc(100vh-108px)] lg:translate-x-0 lg:self-start lg:shadow-none ${collapsed ? "lg:invisible lg:w-0 lg:border-0 lg:p-0" : "lg:visible lg:w-80"}`}
    >
      <div className="flex min-h-full min-w-0 flex-col rounded-[var(--radius-card)] border border-border bg-surface p-4">
        <button type="button" aria-label={t("Tutup navigasi")} onClick={onClose} className="mb-2 flex h-10 w-10 self-end items-center justify-center rounded-lg border border-border text-xl text-foreground hover:bg-surface-muted lg:hidden">×</button>
        <p className="mb-4 px-2 pt-2 text-sm font-bold text-foreground">
          {t(dashboardLabel ?? `Dashboard ${role === "SUPER_ADMIN" ? "Super Admin" : role === "KEPSEK" ? "Kepsek" : role === "KURIKULUM" ? "Kurikulum" : role === "GURU" ? "Guru" : role === "SISWA" ? "Siswa" : "Admin"}`)}
          <br />
          <span className="text-accent-text">- {t(sectionLabel ?? [...items, ...learningItems].find((item) => item.key === activeKey)?.label ?? "Dashboard")}</span>
        </p>
        <nav className="flex flex-col gap-1">{items.map(renderItem)}</nav>
        {learningItems.length > 0 && (
          <div className="mt-4 border-t border-border pt-3">
            <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{t("Ruang Pembelajaran")}</p>
            {learningItems.map(renderItem)}
          </div>
        )}
        {onFeedback && (
          <button type="button" onClick={() => { onFeedback(); onClose(); }} className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-muted-foreground transition-colors hover:bg-surface-muted">
            <Icon item="LAPORAN" />
            <span>{t(feedbackLabel)}</span>
          </button>
        )}
        {isImpersonating && onReturnToSuperAdmin && (
          <Button
            type="button"
            size="md"
            variant="outline"
            onClick={() => {
              onReturnToSuperAdmin();
              onClose();
            }}
            className="mt-auto mb-3 w-full rounded-xl"
          >
            {t("Kembali ke Super Admin")}
          </Button>
        )}
        <LanguageSelector className={`${isImpersonating ? "" : "mt-auto"} mb-3`} />
        <Button size="md" onClick={onLogout} className="w-full rounded-xl" variant="outline">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
            <path d="M10 17l5-5-5-5M15 12H3M21 4v16" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {t("Keluar")}
        </Button>
      </div>
    </aside>
    {!open && (
      <MobileBottomNav
        role={role}
        activeKey={activeKey ?? "DASHBOARD"}
        onNavigate={onNavigate}
        onLinkClick={onLinkClick}
      />
    )}
    </>
  );
}
