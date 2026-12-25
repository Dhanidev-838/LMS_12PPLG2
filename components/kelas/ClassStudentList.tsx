"use client";

import { useRouter } from "next/navigation";
import { useLanguage } from "@/lib/i18n";
import ClassMemberPresence from "@/components/kelas/ClassMemberPresence";

export interface ClassStudentItem {
  siswaId: string;
  siswa: {
    id: string;
    nama: string;
    fotoProfil: string | null;
    isActive?: boolean;
    accountStatus?: "ACTIVE" | "INACTIVE";
    kelasReferensi: { label: string } | null;
  };
}

interface Props {
  students: ClassStudentItem[];
  emptyText?: string;
  showRombel?: boolean;
  statusAction?: (student: ClassStudentItem["siswa"]) => void;
  busyStudentId?: string | null;
}

export default function ClassStudentList({
  students,
  emptyText,
  showRombel = true,
  statusAction,
  busyStudentId,
}: Props) {
  const router = useRouter();
  const { t } = useLanguage();

  if (students.length === 0) {
    return <p className="text-sm text-muted-foreground">{t(emptyText ?? "Belum ada siswa di kelas ini.")}</p>;
  }

  return (
    <div className="divide-y divide-border overflow-hidden rounded-[var(--radius-card)] border border-border">
      {[...students]
        .sort((a, b) => {
          const statusDiff = Number(b.siswa.accountStatus !== "INACTIVE") - Number(a.siswa.accountStatus !== "INACTIVE");
          if (statusDiff !== 0) return statusDiff;
          return a.siswa.nama.localeCompare(b.siswa.nama);
        })
        .map((item) => (
          <div key={item.siswaId} className="flex items-center gap-3 bg-surface p-3">
            <button
              type="button"
              onClick={() => router.push(`/profil/${item.siswa.id}`)}
              className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
            >
              <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-muted text-xs font-bold text-muted-foreground">
                {item.siswa.fotoProfil ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.siswa.fotoProfil} alt={item.siswa.nama} className="h-full w-full object-cover" />
                ) : (
                  item.siswa.nama.charAt(0)
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-foreground">{item.siswa.nama}</p>
                {showRombel && (
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {item.siswa.kelasReferensi?.label ?? t("Belum Ada Rombel")}
                  </p>
                )}
                <ClassMemberPresence
                  isActive={item.siswa.isActive ?? false}
                  accountStatus={item.siswa.accountStatus ?? "ACTIVE"}
                  t={t}
                />
              </div>
            </button>
            {statusAction && (
              <button
                type="button"
                disabled={busyStudentId === item.siswa.id}
                onClick={() => statusAction(item.siswa)}
                className={`shrink-0 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors disabled:cursor-wait disabled:opacity-60 ${
                  item.siswa.accountStatus === "INACTIVE"
                    ? "border-green-200 text-green-700 hover:bg-green-50"
                    : "border-danger text-danger hover:bg-danger-subtle"
                }`}
              >
                {busyStudentId === item.siswa.id
                  ? t("Memproses...")
                  : t(item.siswa.accountStatus === "INACTIVE" ? "Aktifkan" : "Nonaktifkan")}
              </button>
            )}
          </div>
        ))}
    </div>
  );
}
