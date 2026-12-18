"use client";

import { useState } from "react";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import KelasTargetSelector from "@/components/kelas/KelasTargetSelector";
import { useLanguage } from "@/lib/i18n";

interface Props {
  open: boolean;
  materiId: string | null;
  onClose: () => void;
  onSuccess: () => void;
}

export default function ModalKirimMateri({ open, materiId, onClose, onSuccess }: Props) {
  const { t } = useLanguage();
  const [selectedKelasIds, setSelectedKelasIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function close() {
    setSelectedKelasIds([]);
    setError("");
    onClose();
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!materiId) return;
    if (selectedKelasIds.length === 0) {
      setError(t("Pilih minimal 1 kelas tujuan."));
      return;
    }
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/materi/${materiId}/kirim-ke-kelas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kelasIds: selectedKelasIds }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Materi gagal dikirim.");
      onSuccess();
      close();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Materi gagal dikirim.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open={open} onClose={close} title={t("Kirim Materi ke Kelas")} maxWidth="max-w-lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        <KelasTargetSelector value={selectedKelasIds} onChange={setSelectedKelasIds} disabled={loading} />
        {error && <p role="alert" className="text-xs font-medium text-danger">{t(error)}</p>}
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={close} className="flex-1">{t("Batal")}</Button>
          <Button type="submit" loading={loading} className="flex-1">{t("Kirim Materi")}</Button>
        </div>
      </form>
    </Modal>
  );
}
