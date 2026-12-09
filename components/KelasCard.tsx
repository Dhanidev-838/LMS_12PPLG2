"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Badge from "./ui/Badge";
import { useLanguage } from "@/lib/i18n";
import TranslateContent from "./TranslateContent";

export interface KelasData {
  id: string;
  judul: string;
  deskripsi: string | null;
  kelasReferensi?: { id: string; label: string; jenjang?: string; tingkat: number | null; rombel: string | null; jurusan: { id: string; nama: string } | null } | null;
  _count?: { siswa: number };
}

interface KelasCardProps {
  data: KelasData;
  isEditable?: boolean;
  onEdit?: (kelas: KelasData) => void;
  onDelete?: (kelasId: string) => void;
  basePath?: string;
}

export default function KelasCard({
  data,
  isEditable = false,
  onEdit,
  onDelete,
  basePath = "/admin/kelas",
}: KelasCardProps) {
  const router = useRouter();
  const { t } = useLanguage();
  const [menuOpen, setMenuOpen] = useState(false);

  const label = data.judul || t("Tanpa Judul");

  return (
    <div
      onClick={() => router.push(`${basePath}/${data.id}`)}
      className="group relative cursor-pointer rounded-xl border border-border bg-surface text-foreground transition-colors duration-150 hover:border-accent hover:bg-surface-muted"
    >
      <div className="flex items-center justify-between px-4 pt-4">
        <div className="flex min-w-0 items-center gap-2">
          <TranslateContent
            text={label}
            className="min-w-0"
            textClassName="block truncate text-sm font-semibold text-foreground"
          />
          <Badge tone="brand">{data._count?.siswa ?? 0} {t("siswa")}</Badge>
        </div>

        {isEditable && (
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={t("Opsi kelas")}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent-subtle hover:text-foreground"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
                <circle cx="12" cy="5" r="1.5" />
                <circle cx="12" cy="12" r="1.5" />
                <circle cx="12" cy="19" r="1.5" />
              </svg>
            </button>

            {menuOpen && (
              <div className="absolute right-0 top-8 z-20 w-32 overflow-hidden rounded-lg border border-border bg-surface shadow-md">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onEdit?.(data);
                  }}
                  className="block w-full cursor-pointer px-3 py-2 text-left text-xs font-medium text-foreground hover:bg-accent-subtle"
                >
                  {t("Edit Kelas")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onDelete?.(data.id);
                  }}
                  className="block w-full cursor-pointer px-3 py-2 text-left text-xs font-medium text-danger hover:bg-danger-subtle"
                >
                  {t("Hapus Kelas")}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* deskripsi -- strip walas dihapus total */}
      <div className="px-4 py-3">
        {data.deskripsi ? (
          <TranslateContent
            text={data.deskripsi}
            className="block"
            textClassName="block line-clamp-2 text-xs italic text-muted-foreground"
          />
        ) : (
          <p className="text-xs italic text-muted-foreground">{t("Belum ada deskripsi.")}</p>
        )}
      </div>

      <div className="flex items-center gap-1 border-t border-border px-4 py-2.5">
        <span className="flex min-h-10 items-center text-[11px] font-semibold text-accent-text">{t("Lihat kelas")} <span aria-hidden="true" className="ml-1">→</span></span>
      </div>
    </div>
  );
}
