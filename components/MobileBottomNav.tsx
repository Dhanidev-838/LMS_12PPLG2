"use client";

import Link from "next/link";
import { useLanguage } from "@/lib/i18n";

export type MobileNavRole = "GURU" | "SISWA";

interface Props {
  role: MobileNavRole;
  activeKey: "DASHBOARD" | "KELAS" | "ASESMEN" | "TUGAS" | "MATERI" | "PERFORMA" | "PROFILE";
  onLinkClick?: (event: React.MouseEvent<HTMLAnchorElement>, href: string) => void;
}

const ICONS = {
  DASHBOARD: <path d="M4 13h6V4H4v9Zm0 7h6v-4H4v4Zm10 0h6v-9h-6v9Zm0-16v4h6V4h-6Z" />,
  KELAS: <path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6" />,
  ASESMEN: <path d="M12 2l3 6 6.5.9-4.7 4.6L18 20l-6-3.4L6 20l1.2-6.5L2.5 8.9 9 8l3-6Z" />,
  TUGAS: <path d="M9 3h6l1 3H8l1-3ZM6 6h12v15H6zM9 11h6M9 15h6" />,
  MATERI: <path d="M6 3h8l4 4v14H6zM14 3v5h5M9 13h6M9 17h6" />,
};

export default function MobileBottomNav({ role, activeKey, onLinkClick }: Props) {
  const { t } = useLanguage();
  const base = role === "GURU" ? "/guru" : "/siswa";
  const items = [
    { key: "ASESMEN" as const, label: "Asesmen", href: `${base}/asesmen` },
    { key: "TUGAS" as const, label: "Tugas", href: `${base}/tugas` },
    { key: "DASHBOARD" as const, label: "Dashboard", href: base },
    { key: "KELAS" as const, label: "Kelas", href: `${base}/kelas` },
    { key: "MATERI" as const, label: "Materi", href: `${base}/materi` },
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
            onClick={(event) => onLinkClick?.(event, item.href)}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-[18px] px-1 text-[10px] font-semibold ${center ? "-mt-5 h-16 bg-accent text-accent-foreground shadow-lg" : active ? "bg-accent-subtle text-accent-text" : "text-muted-foreground"}`}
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
