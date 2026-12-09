"use client";

import { useEffect, useState } from "react";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import { Select } from "@/components/ui/Input";
import { useLanguage } from "@/lib/i18n";
import { showAlert, showConfirm } from "@/lib/dialog";
import { TranslatedOption } from "@/components/TranslateContent";

interface KelasReferensiOption {
  id: string;
  label: string;
  kelas: { id: string } | null;
}

interface ModalTambahKelasRombelProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function ModalTambahKelasRombel({ open, onClose, onSuccess }: ModalTambahKelasRombelProps) {
  const { t } = useLanguage();
  const [mode, setMode] = useState<"ALL_MISSING" | "SINGLE">("ALL_MISSING");
  const [kelasReferensiId, setKelasReferensiId] = useState("");
  const [referensiList, setReferensiList] = useState<KelasReferensiOption[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    let active = true;
    fetch("/api/kelas-referensi")
      .then(async (response) => {
        const result: { data?: KelasReferensiOption[]; error?: string } = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Gagal memuat daftar kelas rombel.");
        if (!Array.isArray(result.data)) throw new Error("Daftar kelas rombel tidak valid.");
        if (active) setReferensiList(result.data);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Gagal memuat daftar kelas rombel.");
      })
      .finally(() => {
        if (active) setLoadingList(false);
      });
    return () => { active = false; };
  }, [open]);

  const rombelBelumDibuat = referensiList.filter((item) => !item.kelas);

  function closeModal(force = false) {
    if (submitting && !force) return;
    setMode("ALL_MISSING");
    setKelasReferensiId("");
    setError("");
    setLoadingList(true);
    onClose();
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (mode === "SINGLE" && !kelasReferensiId) {
      setError(t("Pilih kelas rombel terlebih dahulu."));
      return;
    }
    if (mode === "ALL_MISSING" && rombelBelumDibuat.length === 0) {
      setError(t("Semua kelas rombel sudah memiliki kelas."));
      return;
    }
    if (mode === "ALL_MISSING" && !(await showConfirm(
      t("Buat {count} kelas pembelajaran untuk semua rombel yang belum memiliki kelas?")
        .replace("{count}", String(rombelBelumDibuat.length))
    ))) return;

    setSubmitting(true);
    try {
      const response = await fetch("/api/kelas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, ...(mode === "SINGLE" ? { kelasReferensiId } : {}) }),
      });
      const result: { message?: string; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Kelas gagal dibuat.");
      await showAlert(result.message ?? t("Kelas rombel berhasil diproses."));
      onSuccess();
      closeModal(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("Kelas gagal dibuat."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal open={open} onClose={closeModal} title={t("Buat Kelas dari Rombel")} maxWidth="max-w-lg" dismissible={!submitting}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {([
            ["ALL_MISSING", "Buat semua yang belum ada"],
            ["SINGLE", "Buat satu rombel"],
          ] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              onClick={() => setMode(value)}
              className={`min-h-10 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                mode === value ? "border-accent bg-accent text-accent-foreground" : "border-border text-foreground hover:bg-surface-muted"
              }`}
            >
              {t(label)}
            </button>
          ))}
        </div>

        {mode === "ALL_MISSING" ? (
          <div className="rounded-lg border border-border bg-surface-muted p-3 text-sm text-foreground">
            {loadingList
              ? t("Memuat daftar rombel...")
              : t("{count} rombel belum memiliki kelas pembelajaran. Kelas yang sudah ada tidak akan digandakan.")
                  .replace("{count}", String(rombelBelumDibuat.length))}
          </div>
        ) : (
          <Select
            label={t("Pilih kelas rombel")}
            placeholder={loadingList ? t("Memuat...") : t("Pilih rombel")}
            value={kelasReferensiId}
            onChange={(event) => setKelasReferensiId(event.target.value)}
            disabled={loadingList}
            required
          >
            {rombelBelumDibuat.map((item) => (
              <TranslatedOption key={item.id} value={item.id} text={item.label} />
            ))}
          </Select>
        )}

        {error && <p role="alert" className="text-sm text-danger">{t(error)}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={submitting} onClick={() => closeModal()}>{t("Batal")}</Button>
          <Button
            type="submit"
            disabled={loadingList || (mode === "ALL_MISSING" && rombelBelumDibuat.length === 0)}
            loading={submitting}
          >
            {t(mode === "ALL_MISSING" ? "Buat semua kelas" : "Buat kelas rombel")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}