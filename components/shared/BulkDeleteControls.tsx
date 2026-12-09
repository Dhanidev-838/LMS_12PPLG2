"use client";

import { useEffect, useState } from "react";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { useLanguage } from "@/lib/i18n";

export type CleanupResource = "kelas" | "asesmen" | "materi" | "tugas";

const resourceLabels: Record<CleanupResource, string> = {
  kelas: "Kelas",
  asesmen: "Asesmen",
  materi: "Materi",
  tugas: "Tugas",
};

interface BulkDeleteControlsProps {
  resources: readonly CleanupResource[];
  onComplete?: () => void;
}

export default function BulkDeleteControls({ resources, onComplete }: BulkDeleteControlsProps) {
  const { t } = useLanguage();
  const [counts, setCounts] = useState<Partial<Record<CleanupResource, number | null>>>({});
  const [scope, setScope] = useState<"OWN_CONTENT" | "ALL_CONTENT" | null>(null);
  const [loadingCounts, setLoadingCounts] = useState(true);
  const [selectedResource, setSelectedResource] = useState<CleanupResource | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [warning, setWarning] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const resourceKey = resources.join(",");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/data-cleanup", { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error ?? "Gagal memuat jumlah data.");
        if (!cancelled) {
          setCounts(payload.data ?? {});
          setScope(payload.scope ?? null);
          setError("");
        }
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(cause instanceof Error ? t(cause.message) : t("Gagal memuat jumlah data."));
      })
      .finally(() => {
        if (!cancelled) setLoadingCounts(false);
      });
    return () => {
      cancelled = true;
    };
  }, [resourceKey, refreshKey, t]);

  const expectedConfirmation = selectedResource ? `HAPUS ${selectedResource.toUpperCase()}` : "";

  async function handleDelete() {
    if (!selectedResource || confirmation !== expectedConfirmation) return;
    setSubmitting(true);
    setError("");
    setSuccess("");
    try {
      const response = await fetch("/api/data-cleanup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resource: selectedResource, confirmation }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Penghapusan data gagal.");

      setSuccess(payload.message ?? t("Data berhasil dihapus."));
      setWarning(payload.warning ?? "");
      setSelectedResource(null);
      setConfirmation("");
      setLoadingCounts(true);
      setRefreshKey((current) => current + 1);
      onComplete?.();
    } catch (cause: unknown) {
      setError(cause instanceof Error ? t(cause.message) : t("Penghapusan data gagal."));
    } finally {
      setSubmitting(false);
    }
  }

  function closeModal() {
    if (submitting) return;
    setSelectedResource(null);
    setConfirmation("");
  }

  return (
    <>
      <section className="mt-5 rounded-xl border border-danger/40 bg-danger-subtle/30 p-4">
        <h2 className="text-sm font-bold text-danger">{t("Hapus semua data lama")}</h2>
        <div className="mt-3 space-y-3">
          <p className="text-xs leading-5 text-muted-foreground">
            {scope === "OWN_CONTENT"
              ? t("Kamu hanya dapat menghapus materi, tugas, dan asesmen yang kamu buat.")
              : t("Admin dan Super Admin dapat menghapus data untuk seluruh sekolah.")}
          </p>
          <p className="text-xs leading-5 text-muted-foreground">
            {t("Penghapusan kelas juga menghapus pengumuman dan keanggotaan kelas, tetapi materi, tugas, dan asesmen tetap ada tanpa kelas tujuan.")}
          </p>
          <div className="flex flex-wrap gap-2">
            {resources.map((resource) => {
              const count = counts[resource];
              return (
                <Button
                  key={resource}
                  type="button"
                  variant="danger"
                  size="sm"
                  disabled={loadingCounts || !count}
                  onClick={() => {
                    setSelectedResource(resource);
                    setConfirmation("");
                    setError("");
                  }}
                >
                  {t(`Hapus semua ${resourceLabels[resource].toLowerCase()}`)} ({loadingCounts ? "…" : count ?? 0})
                </Button>
              );
            })}
          </div>
          {error && !selectedResource && <p role="alert" className="text-sm text-danger">{error}</p>}
          {success && <p role="status" className="text-sm text-foreground">{t(success)}</p>}
          {warning && <p role="alert" className="text-sm text-danger">{t(warning)}</p>}
        </div>
      </section>

      <Modal open={!!selectedResource} onClose={closeModal} title={t("Konfirmasi hapus massal")} dismissible={!submitting}>
        {selectedResource && (
          <div className="space-y-4">
            <div className="rounded-lg border border-danger/30 bg-danger-subtle p-3 text-sm text-danger">
              <p className="font-bold">{t("Tindakan ini tidak dapat dibatalkan.")}</p>
              <p className="mt-1">
                {t("Data terkait seperti jawaban siswa, soal, lampiran, akses, dan relasi kelas juga akan dihapus.")}
              </p>
              <p className="mt-2 font-semibold">
                {counts[selectedResource] ?? 0} {t(resourceLabels[selectedResource].toLowerCase())}
              </p>
            </div>
            <label className="block text-xs font-semibold text-foreground">
              {t("Ketik")} <code className="rounded bg-surface-muted px-1.5 py-0.5">{expectedConfirmation}</code> {t("untuk melanjutkan")}
              <input
                autoComplete="off"
                className="mt-1 min-h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground outline-none focus:border-danger"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
              />
            </label>
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" disabled={submitting} onClick={closeModal}>{t("Batal")}</Button>
              <Button
                type="button"
                variant="danger"
                loading={submitting}
                disabled={confirmation !== expectedConfirmation}
                onClick={() => void handleDelete()}
              >
                {t("Hapus semua")}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
