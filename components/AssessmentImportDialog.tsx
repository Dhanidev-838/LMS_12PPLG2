"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { useLanguage } from "@/lib/i18n";

interface ImportedQuestionRow {
  rowNumber: number;
  tipe: "PILIHAN_GANDA" | "CHECKBOX" | "ESSAY";
  pertanyaan: string;
  state: "READY" | "ERROR";
  message: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onComplete: () => void;
  asesmenId: string;
}

export default function AssessmentImportDialog({ open, onClose, onComplete, asesmenId }: Props) {
  const { t } = useLanguage();
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<ImportedQuestionRow[]>([]);
  const [summary, setSummary] = useState<{ siap: number; bermasalah: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [committed, setCommitted] = useState(false);

  function close() {
    if (busy) return;
    setFile(null);
    setRows([]);
    setSummary(null);
    setError("");
    setCommitted(false);
    onClose();
  }

  async function submit(action: "preview" | "commit") {
    if (!file) {
      setError(t("Pilih file terlebih dahulu."));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const formData = new FormData();
      formData.set("action", action);
      formData.set("file", file);
      const response = await fetch(`/api/asesmen/${asesmenId}/soal-import`, {
        method: "POST",
        body: formData,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Dokumen soal gagal diproses.");
      if (action === "preview") {
        setRows(result.data ?? []);
        setSummary(result.summary ?? null);
      } else {
        setRows(result.data?.rows ?? []);
        setSummary({
          siap: result.data?.created ?? 0,
          bermasalah: result.data?.failed ?? 0,
        });
        setCommitted(true);
        onComplete();
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Dokumen soal gagal diproses.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={close} title={t("Impor Soal Ujian atau Kuis")} maxWidth="max-w-3xl" dismissible={!busy}>
      <div className="space-y-4">
        {!committed && (
          <>
            <p className="text-sm text-muted-foreground">
              {t("Dukung Excel (.xlsx), Word (.docx), dan PDF (.pdf). Untuk DOCX/PDF gunakan format bernomor dan baris opsi A–F, lalu tuliskan Kunci Jawaban.")}
            </p>
            <div className="flex flex-wrap gap-3">
              <a href={`/api/asesmen/${asesmenId}/soal-import?format=excel-template`} className="text-sm font-semibold text-accent-text underline underline-offset-2">
                {t("Unduh template Excel")}
              </a>
              <a href={`/api/asesmen/${asesmenId}/soal-import?format=excel`} className="text-sm font-semibold text-accent-text underline underline-offset-2">
                {t("Ekspor bank soal Excel")}
              </a>
              <a href={`/api/asesmen/${asesmenId}/soal-import?format=docx`} className="text-sm font-semibold text-accent-text underline underline-offset-2">
                {t("Ekspor Word")}
              </a>
              <a href={`/api/asesmen/${asesmenId}/soal-import?format=pdf`} className="text-sm font-semibold text-accent-text underline underline-offset-2">
                {t("Ekspor PDF")}
              </a>
            </div>
            <label className="block text-sm font-semibold text-foreground">
              {t("File soal")}
              <input
                type="file"
                accept=".xlsx,.docx,.pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf"
                onChange={(event) => {
                  setFile(event.target.files?.[0] ?? null);
                  setRows([]);
                  setSummary(null);
                  setError("");
                }}
                className="mt-1 block min-h-11 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-surface-muted file:px-3 file:py-1 file:font-semibold"
              />
            </label>
          </>
        )}

        {error && <p role="alert" className="rounded-lg border border-danger bg-danger-subtle p-3 text-sm text-danger">{t(error)}</p>}

        {summary && (
          <div className="flex gap-2 text-xs">
            <span className="rounded-full bg-success-subtle px-3 py-1.5 font-semibold text-success">{t("Siap/berhasil")}: {summary.siap}</span>
            <span className="rounded-full bg-danger-subtle px-3 py-1.5 font-semibold text-danger">{t("Bermasalah")}: {summary.bermasalah}</span>
          </div>
        )}

        {rows.length > 0 && (
          <div className="max-h-72 overflow-auto rounded-lg border border-border">
            <table className="w-full min-w-[34rem] text-left text-xs">
              <thead className="sticky top-0 bg-surface-muted text-muted-foreground">
                <tr><th className="px-3 py-2">{t("Baris")}</th><th className="px-3 py-2">{t("Soal")}</th><th className="px-3 py-2">{t("Status")}</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((row) => (
                  <tr key={`${row.rowNumber}-${row.pertanyaan}`}>
                    <td className="px-3 py-2 text-muted-foreground">{row.rowNumber}</td>
                    <td className="max-w-96 px-3 py-2 text-foreground">
                      <p className="truncate">{row.pertanyaan}</p>
                      {row.message && <p className="mt-1 text-danger">{t(row.message)}</p>}
                    </td>
                    <td className="px-3 py-2">
                      <span className={`rounded-full px-2 py-1 font-semibold ${row.state === "READY" ? "bg-success-subtle text-success" : "bg-danger-subtle text-danger"}`}>
                        {t(row.state === "READY" ? "Siap" : "Perlu diperbaiki")}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="outline" disabled={busy} onClick={close}>{t(committed ? "Tutup" : "Batal")}</Button>
          {!committed && rows.length === 0 && (
            <Button type="button" loading={busy} disabled={!file} onClick={() => void submit("preview")}>{t("Tampilkan preview")}</Button>
          )}
          {!committed && rows.length > 0 && (
            <Button type="button" loading={busy} disabled={!rows.some((row) => row.state === "READY")} onClick={() => void submit("commit")}>{t("Konfirmasi impor")}</Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
