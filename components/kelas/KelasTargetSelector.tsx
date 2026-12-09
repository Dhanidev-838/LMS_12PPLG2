"use client";

import { useEffect, useMemo, useState } from "react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { Select } from "@/components/ui/Input";
import { useLanguage } from "@/lib/i18n";
import { TranslatedOption } from "@/components/TranslateContent";

interface KelasReferensi {
  id: string;
  label: string;
  jenjang: string;
  tingkat: number | null;
  rombel: string | null;
  jurusanId: string | null;
  jurusan: { id: string; nama: string } | null;
}

interface KelasOption {
  id: string;
  judul: string;
  kelasReferensi: KelasReferensi | null;
}

interface KelasTargetSelectorProps {
  value: string[];
  onChange: (kelasIds: string[]) => void;
  disabled?: boolean;
}

type TargetMode = "JURUSAN_KELAS" | "MANUAL" | "KELAS_ROMBEL";
const NO_JURUSAN = "__tanpa_jurusan__";

function classLabel(kelas: KelasOption) {
  return kelas.kelasReferensi?.label ?? kelas.judul;
}

export default function KelasTargetSelector({ value, onChange, disabled = false }: KelasTargetSelectorProps) {
  const { t } = useLanguage();
  const [kelasList, setKelasList] = useState<KelasOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [mode, setMode] = useState<TargetMode>("JURUSAN_KELAS");
  const [jurusanId, setJurusanId] = useState("");
  const [tingkat, setTingkat] = useState("");
  const [rombelId, setRombelId] = useState("");
  const [directKelasId, setDirectKelasId] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/kelas", { cache: "no-store" })
      .then(async (response) => {
        const result: { data?: KelasOption[]; error?: string } = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Gagal memuat daftar kelas.");
        if (!Array.isArray(result.data)) throw new Error("Daftar kelas tidak valid.");
        if (active) setKelasList(result.data);
      })
      .catch((cause: unknown) => {
        if (active) setLoadError(cause instanceof Error ? cause.message : "Gagal memuat daftar kelas.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, []);

  const mappedClasses = useMemo(
    () => kelasList.filter((kelas) => kelas.kelasReferensi),
    [kelasList]
  );
  const hasNoMajor = mappedClasses.some((kelas) => !kelas.kelasReferensi?.jurusanId);
  const jurusanOptions = useMemo(() => {
    const options = new Map<string, string>();
    for (const kelas of mappedClasses) {
      const jurusan = kelas.kelasReferensi?.jurusan;
      if (jurusan) options.set(jurusan.id, jurusan.nama);
    }
    return Array.from(options, ([id, nama]) => ({ id, nama })).sort((a, b) => a.nama.localeCompare(b.nama));
  }, [mappedClasses]);
  const allGrades = useMemo(() => {
    const refs = mappedClasses
      .map((kelas) => kelas.kelasReferensi)
      .filter((referensi): referensi is KelasReferensi => referensi !== null);
    return Array.from(new Set(refs.map((referensi) => referensi.tingkat).filter((value): value is number => value !== null)))
      .sort((a, b) => a - b);
  }, [mappedClasses]);
  const groupClasses = mappedClasses.filter((kelas) => {
    const reference = kelas.kelasReferensi;
    if (!reference || !tingkat || reference.tingkat?.toString() !== tingkat) return false;
    if (!jurusanId) return false;
    return jurusanId === NO_JURUSAN ? !reference.jurusanId : reference.jurusanId === jurusanId;
  });
  const manualCandidates = kelasList.filter((kelas) => {
    const reference = kelas.kelasReferensi;
    if (!reference) return !jurusanId && !tingkat;
    if (jurusanId && (jurusanId === NO_JURUSAN ? Boolean(reference.jurusanId) : reference.jurusanId !== jurusanId)) return false;
    if (tingkat && reference.tingkat?.toString() !== tingkat) return false;
    return true;
  });
  const manualGrades = Array.from(new Set(
    mappedClasses
      .filter((kelas) => {
        const reference = kelas.kelasReferensi;
        if (!reference) return false;
        if (!jurusanId) return true;
        return jurusanId === NO_JURUSAN ? !reference.jurusanId : reference.jurusanId === jurusanId;
      })
      .map((kelas) => kelas.kelasReferensi?.tingkat)
      .filter((value): value is number => value !== null && value !== undefined)
  )).sort((a, b) => a - b);
  const selectedClassLabels = value.map((id) => ({
    id,
    label: classLabel(kelasList.find((kelas) => kelas.id === id) ?? { id, judul: id, kelasReferensi: null }),
  }));

  function addKelas(ids: string[]) {
    const next = Array.from(new Set([...value, ...ids]));
    onChange(next);
  }

  function toggleKelas(id: string) {
    onChange(value.includes(id) ? value.filter((kelasId) => kelasId !== id) : [...value, id]);
  }

  return (
    <div className="space-y-3">
      <div>
        <p className="mb-1.5 text-xs font-semibold text-foreground">{t("Kelas/Rombel tujuan")}</p>
        <div className="grid grid-cols-3 gap-1 rounded-lg border border-border bg-surface-muted p-1">
          {([
            ["JURUSAN_KELAS", "Jurusan & kelas"],
            ["MANUAL", "Pilih manual"],
            ["KELAS_ROMBEL", "Kelas rombel"],
          ] as const).map(([targetMode, label]) => (
            <button
              key={targetMode}
              type="button"
              aria-pressed={mode === targetMode}
              disabled={disabled}
              onClick={() => setMode(targetMode)}
              className={`min-h-9 cursor-pointer rounded-md px-2 py-1.5 text-[11px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                mode === targetMode ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t(label)}
            </button>
          ))}
        </div>
      </div>

      {loading ? <p className="text-xs text-muted-foreground">{t("Memuat daftar kelas...")}</p> : (
        <>
          {mode === "JURUSAN_KELAS" && (
            <div className="space-y-2 rounded-lg border border-border p-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <Select
                  label={t("Jurusan")}
                  placeholder={t("Pilih jurusan")}
                  value={jurusanId}
                  onChange={(event) => { setJurusanId(event.target.value); setTingkat(""); }}
                  disabled={disabled}
                >
                  {jurusanOptions.map((item) => <TranslatedOption key={item.id} value={item.id} text={item.nama} />)}
                  {hasNoMajor && <option value={NO_JURUSAN}>{t("Tanpa jurusan")}</option>}
                </Select>
                <Select
                  label={t("Tingkat kelas")}
                  placeholder={t("Pilih kelas")}
                  value={tingkat}
                  onChange={(event) => setTingkat(event.target.value)}
                  disabled={disabled || !jurusanId}
                >
                  {allGrades
                    .filter((grade) => mappedClasses.some((kelas) => {
                      const reference = kelas.kelasReferensi;
                      return reference?.tingkat === grade && (jurusanId === NO_JURUSAN ? !reference.jurusanId : reference?.jurusanId === jurusanId);
                    }))
                    .map((grade) => <option key={grade} value={grade}>{grade}</option>)}
                </Select>
              </div>
              <Button type="button" size="sm" variant="outline" disabled={disabled || groupClasses.length === 0} onClick={() => addKelas(groupClasses.map((kelas) => kelas.id))}>
                {t("Tambahkan semua {count} rombel").replace("{count}", String(groupClasses.length))}
              </Button>
            </div>
          )}

          {mode === "MANUAL" && (
            <div className="space-y-2 rounded-lg border border-border p-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <Select
                  label={t("Jurusan")}
                  placeholder={t("Semua jurusan")}
                  value={jurusanId}
                  onChange={(event) => { setJurusanId(event.target.value); setTingkat(""); setRombelId(""); }}
                  disabled={disabled}
                >
                  {jurusanOptions.map((item) => <TranslatedOption key={item.id} value={item.id} text={item.nama} />)}
                  {hasNoMajor && <option value={NO_JURUSAN}>{t("Tanpa jurusan")}</option>}
                </Select>
                <Select
                  label={t("Tingkat kelas")}
                  placeholder={t("Semua tingkat")}
                  value={tingkat}
                  onChange={(event) => { setTingkat(event.target.value); setRombelId(""); }}
                  disabled={disabled}
                >
                  {manualGrades
                    .filter((grade) => !jurusanId || mappedClasses.some((kelas) => {
                      const reference = kelas.kelasReferensi;
                      return reference?.tingkat === grade && (jurusanId === NO_JURUSAN ? !reference.jurusanId : reference?.jurusanId === jurusanId);
                    }))
                    .map((grade) => <option key={grade} value={grade}>{grade}</option>)}
                </Select>
              </div>
              <Select
                label={t("Rombel")}
                placeholder={t("Pilih rombel")}
                value={rombelId}
                onChange={(event) => setRombelId(event.target.value)}
                disabled={disabled}
              >
                {manualCandidates.map((kelas) => (
                  <TranslatedOption key={kelas.id} value={kelas.id} text={classLabel(kelas)} />
                ))}
              </Select>
              <Button type="button" size="sm" variant="outline" disabled={disabled || !rombelId} onClick={() => rombelId && addKelas([rombelId])}>
                {t("Tambahkan pilihan")}
              </Button>
            </div>
          )}

          {mode === "KELAS_ROMBEL" && (
            <Select
              label={t("Pilih kelas rombel langsung")}
              placeholder={t("Pilih kelas rombel")}
              value={directKelasId}
              onChange={(event) => {
                const id = event.target.value;
                if (id) addKelas([id]);
                setDirectKelasId("");
              }}
              disabled={disabled}
            >
              {kelasList
                .filter((kelas) => !value.includes(kelas.id))
                .map((kelas) => <TranslatedOption key={kelas.id} value={kelas.id} text={classLabel(kelas)} />)}
            </Select>
          )}
        </>
      )}

      {loadError && <p role="alert" className="text-xs text-danger">{t(loadError)}</p>}
      {selectedClassLabels.length > 0 && (
        <div>
          <p className="mb-1.5 text-xs font-semibold text-muted-foreground">
            {t("Tujuan terpilih")} ({selectedClassLabels.length})
          </p>
          <div className="flex flex-wrap gap-2">
            {selectedClassLabels.map((kelas) => (
              <Badge key={kelas.id} tone="brand" className="flex items-center gap-1">
                {kelas.label}
                <button
                  type="button"
                  aria-label={t("Hapus {label}").replace("{label}", kelas.label)}
                  disabled={disabled}
                  onClick={() => toggleKelas(kelas.id)}
                  className="cursor-pointer hover:text-danger disabled:cursor-not-allowed"
                >
                  ×
                </button>
              </Badge>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
