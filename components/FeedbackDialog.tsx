"use client";

import { useState } from "react";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import { useLanguage } from "@/lib/i18n";

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function FeedbackDialog({ open, onClose }: Props) {
  const { t } = useLanguage();
  const [kategori, setKategori] = useState("BUG");
  const [pesan, setPesan] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kategori, pesan }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Masukan gagal dikirim.");
      setSent(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Masukan gagal dikirim.");
    } finally {
      setBusy(false);
    }
  }

  function close() {
    setKategori("BUG");
    setPesan("");
    setError("");
    setSent(false);
    onClose();
  }

  return (
    <Modal open={open} onClose={close} title={t("Kirim Masukan")} maxWidth="max-w-lg">
      {sent ? (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">{t("Masukan berhasil dikirim. Admin dapat membalasnya dari dashboard.")}</p>
          <Button className="w-full" onClick={close}>{t("Tutup")}</Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <label className="block text-xs font-semibold text-muted-foreground">
            {t("Kategori")}
            <select value={kategori} onChange={(event) => setKategori(event.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground">
              <option value="BUG">{t("Bug / error")}</option>
              <option value="FITUR">{t("Saran fitur")}</option>
              <option value="MATERI">{t("Masalah materi")}</option>
              <option value="AKUN">{t("Masalah akun")}</option>
              <option value="LAINNYA">{t("Lainnya")}</option>
            </select>
          </label>
          <label className="block text-xs font-semibold text-muted-foreground">
            {t("Masukan")}
            <textarea value={pesan} onChange={(event) => setPesan(event.target.value)} minLength={10} maxLength={2000} rows={5} required className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground" />
          </label>
          {error && <p role="alert" className="text-sm text-danger">{t(error)}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={close}>{t("Batal")}</Button>
            <Button type="submit" loading={busy}>{t("Kirim Masukan")}</Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
