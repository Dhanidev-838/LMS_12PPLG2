"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Badge from "./ui/Badge";
import { useLanguage } from "@/lib/i18n";

export interface AkunData {
  id: string;
  nama: string;
  email: string;
  nis?: string | null;
  nik?: string | null;
  fotoProfil?: string | null;
  deskripsi?: string | null;
  role: "SISWA" | "GURU";
  accountStatus?: "ACTIVE" | "INACTIVE";
  kelasReferensi?: { id?: string; label: string; jenjang?: string; tingkat?: number | null; jurusan?: { nama: string } | null } | null; // rombel referensi siswa
  kelasSiswa?: { kelas: { id?: string; judul: string } }[];
  kelasGuruMapel?: { kelas: { id?: string; judul: string }; mapel: { nama: string } }[]; // buat guru
}

interface AkunCardProps {
  data: AkunData;
  isEditable?: boolean;
  onEdit?: (akun: AkunData) => void;
  onDelete?: (id: string) => void;
  onLoginAs?: (akun: AkunData) => void;
  loginAsDisabled?: boolean;
}

export default function AkunCard({
  data,
  isEditable = false,
  onEdit,
  onDelete,
  onLoginAs,
  loginAsDisabled = false,
}: AkunCardProps) {
  const router = useRouter();
  const { t } = useLanguage();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    function handleOutsideClick(event: MouseEvent) {
      const target = event.target;
      if (target instanceof Element && !target.closest("[data-options-menu]")) setMenuOpen(false);
    }
    document.addEventListener("click", handleOutsideClick);
    return () => document.removeEventListener("click", handleOutsideClick);
  }, [menuOpen]);

  const subInfo =
    data.role === "SISWA"
      ? data.kelasReferensi?.label ?? t("Belum ada kelas")
      : data.kelasGuruMapel && data.kelasGuruMapel.length > 0
      ? `${data.kelasGuruMapel[0].mapel.nama} • ${data.kelasGuruMapel.length} kelas`
      : t("Belum ada kelas");

  return (
    <div
      onClick={() => router.push(`/profil/${data.id}`)}
      className="group relative flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-surface p-4 text-foreground transition-colors duration-150 hover:border-accent hover:bg-surface-muted"
    >
      <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-accent-subtle text-sm font-bold text-foreground">
        {data.fotoProfil ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={data.fotoProfil} alt={data.nama} className="h-full w-full object-cover" />
        ) : (
          data.nama.charAt(0)
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-bold text-foreground">{data.nama}</p>
          <Badge tone={data.role === "GURU" ? "brand" : "gray"}>{t(data.role === "SISWA" ? "Siswa" : "Guru")}</Badge>
          <Badge tone={data.accountStatus === "INACTIVE" ? "red" : "green"}>
            {t(data.accountStatus === "INACTIVE" ? "Nonaktif" : "Aktif")}
          </Badge>
        </div>
        <p className="truncate text-xs text-muted-foreground">{data.email}</p>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          {t(data.role === "SISWA" ? "NIS" : "NIK")}: {data.role === "SISWA" ? data.nis : data.nik}
        </p>
        <p className="mt-1 truncate text-[11px] font-medium text-foreground">{subInfo}</p>
        {data.deskripsi && <p className="mt-1 line-clamp-2 text-[11px] italic text-muted-foreground">&quot;{data.deskripsi}&quot;</p>}
      </div>

      {(isEditable || onLoginAs) && (
        <div className="relative flex-shrink-0" data-options-menu onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            aria-label={t("Opsi akun")}
            onClick={() => setMenuOpen((v) => !v)}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-lg font-bold text-muted-foreground hover:bg-accent-subtle"
          >
            ⋯
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-9 z-20 w-40 overflow-hidden rounded-lg border border-border bg-surface py-1 shadow-md">
              {onLoginAs && (
                <button
                  type="button"
                  disabled={loginAsDisabled}
                  onClick={() => {
                    setMenuOpen(false);
                    onLoginAs(data);
                  }}
                  className="block w-full cursor-pointer px-3 py-2 text-left text-xs font-medium text-accent-text hover:bg-accent-subtle disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {t(loginAsDisabled ? "Akun nonaktif" : `Masuk sebagai ${data.role === "GURU" ? "Guru" : "Siswa"}`)}
                </button>
              )}
              <button
                disabled={!isEditable}
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onEdit?.(data);
                }}
                className="block w-full cursor-pointer px-3 py-2 text-left text-xs font-medium text-foreground hover:bg-accent-subtle disabled:hidden"
              >
                {t("Edit")}
              </button>
              <button
                disabled={!isEditable}
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onDelete?.(data.id);
                }}
                className="block w-full cursor-pointer px-3 py-2 text-left text-xs font-medium text-danger hover:bg-danger-subtle disabled:hidden"
              >
                {t("Hapus")}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}