"use client";

import { useEffect, useState } from "react";
import Modal from "./ui/Modal";
import Button from "./ui/Button";
import { useLanguage } from "@/lib/i18n";
import KelasTargetSelector from "@/components/kelas/KelasTargetSelector";

interface ModalKirimTugasProps {
  open: boolean;
  tugasId: string | null;
  onClose: () => void;
  onSuccess: () => void;
}

export default function ModalKirimTugas({ open, tugasId, onClose, onSuccess }: ModalKirimTugasProps) {
  const { t } = useLanguage();
  const [selectedKelasIds, setSelectedKelasIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelectedKelasIds([]);
    setError("");
  }, [open]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!tugasId) return;
    if (selectedKelasIds.length === 0) {
      setError(t("Pilih minimal 1 kelas tujuan."));
      return;
    }

    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/tugas/${tugasId}/kirim-ke-kelas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kelasIds: selectedKelasIds }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(t(data.error ?? "Tugas gagal dikirim."));
        return;
      }
      onSuccess();
      onClose();
    } catch {
      setError(t("Tugas gagal dikirim."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={t("Kirim Tugas ke Kelas")} maxWidth="max-w-lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        <KelasTargetSelector value={selectedKelasIds} onChange={setSelectedKelasIds} disabled={loading} />

        {error && <p className="text-xs font-medium text-danger">{t(error)}</p>}
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onClose} className="flex-1">
            {t("Batal")}
          </Button>
          <Button type="submit" loading={loading} className="flex-1">
            {t("Kirim Tugas")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
