"use client";

import { useEffect, useMemo, useState } from "react";
import KelasCard, { KelasData } from "@/components/KelasCard";
import { Select } from "@/components/ui/Input";
import { TranslatedOption } from "@/components/TranslateContent";
import { useLanguage } from "@/lib/i18n";

interface KelasDirectoryProps {
  kelasList: KelasData[];
  basePath: string;
  isEditable?: boolean;
  onEdit?: (kelas: KelasData) => void;
  onDelete?: (kelasId: string) => void;
}

export default function KelasDirectory({
  kelasList,
  basePath,
  isEditable = false,
  onEdit,
  onDelete,
}: KelasDirectoryProps) {
  const { t } = useLanguage();
  const storageKey = `kelas-directory-filter:${basePath}`;
  const [initialFilters] = useState(() => {
    if (typeof window === "undefined") return null;
    try {
      const saved = window.sessionStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) as { jurusanId?: string; tingkat?: string; rombel?: string; kelasId?: string } : null;
    } catch {
      return null;
    }
  });
  const [jurusanId, setJurusanId] = useState(initialFilters?.jurusanId ?? "");
  const [tingkat, setTingkat] = useState(initialFilters?.tingkat ?? "");
  const [rombel, setRombel] = useState(initialFilters?.rombel ?? "");
  const [kelasId, setKelasId] = useState(initialFilters?.kelasId ?? "");

  useEffect(() => {
    window.sessionStorage.setItem(storageKey, JSON.stringify({ jurusanId, tingkat, rombel, kelasId }));
  }, [jurusanId, kelasId, rombel, storageKey, tingkat]);

  const referensiList = kelasList
    .map((kelas) => kelas.kelasReferensi)
    .filter((referensi): referensi is NonNullable<KelasData["kelasReferensi"]> => Boolean(referensi));
  const jurusanOptions = Array.from(new Map(
    referensiList
      .filter((referensi) => referensi.jurusan)
      .map((referensi) => [referensi.jurusan!.id, referensi.jurusan!.nama])
  ), ([id, nama]) => ({ id, nama })).sort((a, b) => a.nama.localeCompare(b.nama));
  const tingkatOptions = Array.from(new Set(
    referensiList
      .filter((referensi) => !jurusanId || referensi.jurusan?.id === jurusanId)
      .map((referensi) => referensi.tingkat)
      .filter((value): value is number => value !== null && value !== undefined)
  )).sort((a, b) => a - b);
  const rombelOptions = Array.from(new Set(
    referensiList
      .filter((referensi) => (!jurusanId || referensi.jurusan?.id === jurusanId)
        && (!tingkat || referensi.tingkat?.toString() === tingkat))
      .map((referensi) => referensi.rombel)
      .filter((value): value is string => Boolean(value))
  )).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  const filteredKelas = useMemo(() => kelasList.filter((kelas) => {
    const referensi = kelas.kelasReferensi;
    if (kelasId && kelas.id !== kelasId) return false;
    if (jurusanId && referensi?.jurusan?.id !== jurusanId) return false;
    if (tingkat && referensi?.tingkat?.toString() !== tingkat) return false;
    if (rombel && referensi?.rombel !== rombel) return false;
    return true;
  }), [kelasId, jurusanId, kelasList, rombel, tingkat]);

  function resetFilters() {
    setJurusanId("");
    setTingkat("");
    setRombel("");
    setKelasId("");
  }

  return (
    <div className="space-y-4">
      {kelasList.length > 0 && (
        <div className="grid gap-3 rounded-[var(--radius-card)] border border-border bg-surface p-3 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_1.4fr_auto]">
          <Select
            label={t("Jurusan")}
            value={jurusanId}
            onChange={(event) => {
              setJurusanId(event.target.value);
              setTingkat("");
              setRombel("");
            }}
          >
            <option value="">{t("Semua Jurusan")}</option>
            {jurusanOptions.map((option) => (
              <TranslatedOption key={option.id} value={option.id} text={option.nama} />
            ))}
          </Select>
          <Select
            label={t("Tingkat kelas")}
            value={tingkat}
            onChange={(event) => {
              setTingkat(event.target.value);
              setRombel("");
            }}
          >
            <option value="">{t("Semua Tingkat")}</option>
            {tingkatOptions.map((option) => <option key={option} value={option}>{option}</option>)}
          </Select>
          <Select
            label={t("Rombel")}
            value={rombel}
            onChange={(event) => setRombel(event.target.value)}
          >
            <option value="">{t("Semua Rombel")}</option>
            {rombelOptions.map((option) => (
              <TranslatedOption key={option} value={option} text={option} />
            ))}
          </Select>
          <Select
            label={t("Kelas/Rombel")}
            value={kelasId}
            onChange={(event) => setKelasId(event.target.value)}
          >
            <option value="">{t("Semua Kelas/Rombel")}</option>
            {kelasList.map((kelas) => (
              <TranslatedOption key={kelas.id} value={kelas.id} text={kelas.kelasReferensi?.label ?? kelas.judul} />
            ))}
          </Select>
          <button
            type="button"
            onClick={resetFilters}
            className="min-h-10 self-end rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground hover:bg-surface-muted"
          >
            {t("Reset")}
          </button>
        </div>
      )}

      {kelasList.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("Belum ada kelas dibuat.")}</p>
      ) : filteredKelas.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("Tidak ada kelas yang cocok dengan filter.")}</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredKelas.map((kelas) => (
            <KelasCard
              key={kelas.id}
              data={kelas}
              isEditable={isEditable}
              basePath={basePath}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}
