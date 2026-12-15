"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { useLanguage } from "@/lib/i18n";
import type { BulkImportKind, BulkImportRow } from "@/lib/bulk-import";

interface BulkImportDialogProps {
  open: boolean;
  onClose: () => void;
  onComplete: () => void;
  kind: BulkImportKind;
  title: string;
  allowBulkNames?: boolean;
  accountNote?: string;
}

interface ImportResponse {
  data?: BulkImportRow[] | { rows: BulkImportRow[]; created: number; skipped: number; failed: number };
  summary?: { siap: number; sudahAda: number; bermasalah: number };
  error?: string;
}

function isResultList(value: ImportResponse["data"]): value is BulkImportRow[] {
  return Array.isArray(value);
}

function stateLabel(state: BulkImportRow["state"]) {
  switch (state) {
    case "READY": return "Siap";
    case "EXISTS": return "Sudah ada";
    case "DUPLICATE": return "Duplikat";
    case "ERROR": return "Perlu diperbaiki";
    case "IMPORTED": return "Berhasil";
    case "SKIPPED": return "Dilewati";
  }
}

function stateClass(state: BulkImportRow["state"]) {
  if (state === "READY" || state === "IMPORTED") return "bg-success-subtle text-success";
  if (state === "ERROR") return "bg-danger-subtle text-danger";
  return "bg-surface-muted text-muted-foreground";
}

export default function BulkImportDialog({
  open,
  onClose,
  onComplete,
  kind,
  title,
  allowBulkNames = false,
  accountNote,
}: BulkImportDialogProps) {
  const { t } = useLanguage();
  const [file, setFile] = useState<File | null>(null);
  const [names, setNames] = useState("");
  const [rows, setRows] = useState<BulkImportRow[]>([]);
  const [summary, setSummary] = useState<ImportResponse["summary"]>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [committed, setCommitted] = useState(false);
  const [inputMode, setInputMode] = useState<"names" | "excel">("names");
  const useNameEntry = allowBulkNames && inputMode === "names";

  function reset() {
    setFile(null);
    setNames("");
    setRows([]);
    setSummary(undefined);
    setError("");
    setCommitted(false);
    setBusy(false);
    setInputMode("names");
  }

  function close() {
    if (busy) return;
    reset();
    onClose();
  }

  async function submit(action: "preview" | "commit") {
    setBusy(true);
    setError("");
    try {
      let response: Response;
      if (useNameEntry) {
        const values = names.split(/\r?\n/).map((value) => value.trim()).filter(Boolean);
        response = await fetch("/api/bulk-import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind, action, names: values }),
        });
      } else {
        if (!file) throw new Error("Pilih file Excel terlebih dahulu.");
        const formData = new FormData();
        formData.set("kind", kind);
        formData.set("action", action);
        formData.set("file", file);
        response = await fetch("/api/bulk-import", { method: "POST", body: formData });
      }

      const result = await response.json() as ImportResponse;
      if (!response.ok) throw new Error(result.error ?? "Impor gagal diproses.");
      if (action === "preview") {
        if (!isResultList(result.data)) throw new Error("Data preview tidak valid.");
        setRows(result.data);
        setSummary(result.summary);
      } else {
        if (!result.data || isResultList(result.data)) throw new Error("Hasil impor tidak valid.");
        setRows(result.data.rows);
        setSummary({
          siap: result.data.created,
          sudahAda: result.data.skipped,
          bermasalah: result.data.failed,
        });
        setCommitted(true);
        onComplete();
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Impor gagal diproses.");
    } finally {
      setBusy(false);
    }
  }

  const canCommit = rows.some((row) => row.state === "READY" || (kind === "ROMBEL" && row.state === "EXISTS"));
  const templateUrl = `/api/bulk-import?template=${kind}`;
  const exportUrl = `/api/bulk-import?export=${kind}`;

  return (
    <Modal open={open} onClose={close} title={`${t("Impor")} ${t(title)}`} maxWidth="max-w-3xl" dismissible={!busy}>
      <div className="space-y-4">
        {accountNote && <p className="rounded-lg border border-border bg-surface-muted p-3 text-sm text-muted-foreground">{t(accountNote)}</p>}
        {!committed && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              {useNameEntry
                ? t("Masukkan satu nama per baris; nama yang sudah terdaftar akan dilewati.")
                : t("Gunakan file .xlsx. Sistem mendeteksi kolom dari nama header dan menampilkan preview sebelum menyimpan.")}
            </p>
            <div className="flex flex-wrap gap-3">
              <a href={templateUrl} className="text-sm font-semibold text-accent-text underline underline-offset-2">
                {t("Unduh template Excel")}
              </a>
              <a href={exportUrl} className="text-sm font-semibold text-accent-text underline underline-offset-2">
                {t("Ekspor Excel")}
              </a>
            </div>
          </div>
        )}

        {!committed && allowBulkNames && (
          <div className="flex w-fit rounded-lg border border-border p-1" role="group" aria-label={t("Metode input")}>
            <button type="button" onClick={() => { setInputMode("names"); setFile(null); setRows([]); setSummary(undefined); }} aria-pressed={useNameEntry} className={`min-h-9 rounded-md px-3 text-sm font-semibold ${useNameEntry ? "bg-accent text-accent-foreground" : "text-muted-foreground"}`}>
              {t("Input sederet")}
            </button>
            <button type="button" onClick={() => { setInputMode("excel"); setFile(null); setRows([]); setSummary(undefined); }} aria-pressed={!useNameEntry} className={`min-h-9 rounded-md px-3 text-sm font-semibold ${!useNameEntry ? "bg-accent text-accent-foreground" : "text-muted-foreground"}`}>
              {t("Impor Excel")}
            </button>
          </div>
        )}

        {!committed && (useNameEntry ? (
          <label className="block text-sm font-semibold text-foreground">
            {t("Daftar nama")}
            <textarea
              value={names}
              onChange={(event) => { setNames(event.target.value); setRows([]); setSummary(undefined); }}
              rows={5}
              maxLength={100000}
              placeholder={t("Satu nama pada setiap baris")}
              className="mt-1 min-h-32 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm font-normal text-foreground outline-none focus:border-accent"
            />
          </label>
        ) : (
          <label className="block text-sm font-semibold text-foreground">
            {t("File Excel (.xlsx)")}
            <input
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={(event) => { setFile(event.target.files?.[0] ?? null); setRows([]); setSummary(undefined); setError(""); }}
              className="mt-1 block min-h-11 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground file:mr-3 file:rounded-md file:border-0 file:bg-surface-muted file:px-3 file:py-1 file:text-sm file:font-semibold"
            />
          </label>
        ))}

        {error && <p role="alert" className="rounded-lg border border-danger bg-danger-subtle p-3 text-sm text-danger">{t(error)}</p>}

        {summary && (
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-success-subtle px-3 py-1.5 font-semibold text-success">{t("Berhasil/siap")}: {summary.siap}</span>
            <span className="rounded-full bg-surface-muted px-3 py-1.5 font-semibold text-muted-foreground">{t("Dilewati")}: {summary.sudahAda}</span>
            <span className="rounded-full bg-danger-subtle px-3 py-1.5 font-semibold text-danger">{t("Bermasalah")}: {summary.bermasalah}</span>
          </div>
        )}

        {rows.length > 0 && (
          <div className="max-h-72 overflow-auto rounded-lg border border-border">
            <table className="w-full min-w-[36rem] text-left text-xs">
              <thead className="sticky top-0 bg-surface-muted text-muted-foreground">
                <tr>
                  <th className="px-3 py-2">{t("Baris")}</th>
                  <th className="px-3 py-2">{t("Data")}</th>
                  <th className="px-3 py-2">{t("Status")}</th>
                  <th className="px-3 py-2">{t("Keterangan")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((row) => (
                  <tr key={`${row.rowNumber}-${row.summary}`}>
                    <td className="px-3 py-2 text-muted-foreground">{row.rowNumber}</td>
                    <td className="max-w-64 truncate px-3 py-2 text-foreground">{row.summary}</td>
                    <td className="px-3 py-2"><span className={`rounded-full px-2 py-1 font-semibold ${stateClass(row.state)}`}>{t(stateLabel(row.state))}</span></td>
                    <td className="max-w-72 px-3 py-2 text-muted-foreground">{t(row.message)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="outline" disabled={busy} onClick={close}>{t(committed ? "Tutup" : "Batal")}</Button>
          {!committed && rows.length === 0 && (
            <Button type="button" loading={busy} disabled={useNameEntry ? !names.trim() : !file} onClick={() => void submit("preview")}>
              {t("Tampilkan preview")}
            </Button>
          )}
          {!committed && rows.length > 0 && (
            <Button type="button" loading={busy} disabled={!canCommit} onClick={() => void submit("commit")}>
              {t("Konfirmasi impor")}
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
