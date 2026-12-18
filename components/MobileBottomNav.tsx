"use client";

import Link from "next/link";
import { useLanguage } from "@/lib/i18n";
import type { RoleSidebarKey } from "@/components/RoleSidebar";

export type MobileNavRole = "ADMIN" | "SUPER_ADMIN" | "KEPSEK" | "KURIKULUM" | "GURU" | "SISWA";

interface Props {
  role: MobileNavRole;
  activeKey: RoleSidebarKey;
  onLinkClick?: (event: React.MouseEvent<HTMLAnchorElement>, href: string) => void;
  onNavigate?: (key: RoleSidebarKey) => void;
}

const ICONS: Record<RoleSidebarKey, React.ReactNode> = {
  DASHBOARD: <path d="M4 13h6V4H4v9Zm0 7h6v-4H4v4Zm10 0h6v-9h-6v9Zm0-16v4h6V4h-6Z" />,
  KELAS: <path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6" />,
  ASESMEN: <path d="M12 2l3 6 6.5.9-4.7 4.6L18 20l-6-3.4L6 20l1.2-6.5L2.5 8.9 9 8l3-6Z" />,
  TUGAS: <path d="M9 3h6l1 3H8l1-3ZM6 6h12v15H6zM9 11h6M9 15h6" />,
  MATERI: <path d="M6 3h8l4 4v14H6zM14 3v5h5M9 13h6M9 17h6" />,
  ROMBEL: <path d="M4 5h16M4 12h16M4 19h16M8 5v14m8-14v14" />,
  AKUN: <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m16 0v-2a4 4 0 0 0-3-3.87M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7-7.87a4 4 0 0 1 0 7.75" />,
  MAPEL: <path d="M4 5h16v14H4zM8 9h8M8 13h5" />,
  PERFORMA: <path d="M4 19V5M4 19h17M8 16v-4M13 16V8M18 16V4" />,
  PROFILE: <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" />,
  LAPORAN: <path d="M6 2h9l5 5v15H6V2Zm9 0v5h5M9 13h6M9 17h4" />,
};

export default function MobileBottomNav({ role, activeKey, onLinkClick, onNavigate }: Props) {
  const { t } = useLanguage();
  const base = role === "GURU" ? "/guru" : role === "SISWA" ? "/siswa" : role === "ADMIN" ? "/admin" : role === "SUPER_ADMIN" ? "/super-admin" : role === "KEPSEK" ? "/kepsek" : "/kurikulum";
  const items = role === "GURU" || role === "SISWA"
    ? [
        { key: "ASESMEN" as const, label: "Asesmen", href: `${base}/asesmen` },
        { key: "TUGAS" as const, label: "Tugas", href: `${base}/tugas` },
        { key: "DASHBOARD" as const, label: "Dashboard", href: base },
        { key: "KELAS" as const, label: "Kelas", href: `${base}/kelas` },
        { key: "MATERI" as const, label: "Materi", href: `${base}/materi` },
      ]
    : role === "SUPER_ADMIN"
      ? [
          { key: "AKUN" as const, label: "Akun", href: `${base}?tab=AKUN` },
          { key: "ROMBEL" as const, label: "Rombel", href: `${base}?tab=ROMBEL` },
          { key: "DASHBOARD" as const, label: "Dashboard", href: `${base}?tab=DASHBOARD` },
          { key: "KELAS" as const, label: "Kelas", href: `${base}?tab=KELAS` },
          { key: "PERFORMA" as const, label: "Performa", href: `${base}?tab=PERFORMA` },
        ]
      : role === "ADMIN"
        ? [
            { key: "AKUN" as const, label: "Akun", href: `${base}?tab=AKUN` },
            { key: "MAPEL" as const, label: "Mapel", href: `${base}?tab=MAPEL` },
            { key: "DASHBOARD" as const, label: "Dashboard", href: `${base}?tab=DASHBOARD` },
            { key: "KELAS" as const, label: "Kelas", href: `${base}?tab=KELAS` },
            { key: "PERFORMA" as const, label: "Performa", href: `${base}?tab=PERFORMA` },
          ]
        : [
            { key: "AKUN" as const, label: "Akun", href: `${base}?tab=AKUN` },
            { key: "ASESMEN" as const, label: "Asesmen", href: `${base}?tab=ASESMEN` },
            { key: "DASHBOARD" as const, label: "Dashboard", href: base },
            { key: "KELAS" as const, label: "Kelas", href: `${base}?tab=KELAS` },
            { key: "PERFORMA" as const, label: "Performa", href: `${base}?tab=PERFORMA` },
          ];
  return (
    <nav aria-label={t("Navigasi utama")} className="fixed inset-x-3 bottom-3 z-50 grid grid-cols-5 rounded-[22px] border border-border bg-surface/95 px-1 py-1.5 shadow-[0_10px_35px_rgba(15,23,42,.22)] backdrop-blur lg:hidden">
      {items.map((item) => {
        const active = activeKey === item.key;
        const center = item.key === "DASHBOARD";
        return (
          <Link
            key={item.key}
            href={item.href}
            onClick={(event) => {
              if (onNavigate) {
                event.preventDefault();
                onNavigate(item.key);
              } else {
                onLinkClick?.(event, item.href);
              }
            }}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-[18px] px-1 text-[10px] font-semibold ${center ? `-mt-5 h-16 ${active ? "bg-accent text-accent-foreground shadow-lg" : "text-muted-foreground"}` : active ? "bg-accent-subtle text-accent-text" : "text-muted-foreground"}`}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
              {ICONS[item.key]}
            </svg>
            <span>{t(item.label)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
