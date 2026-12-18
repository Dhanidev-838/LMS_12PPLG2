"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useLanguage } from "@/lib/i18n";

interface PreviewItem {
  id: string;
  kategori: string;
  pesan: string;
  status: "BARU" | "DIPROSES" | "SELESAI";
  createdAt: string;
  user: { nama: string; role: string };
}

interface PreviewResponse {
  data?: PreviewItem[];
  summary?: { total: number; newCount: number };
  error?: string;
}

interface FeedbackNotificationBellProps {
  onOpenInbox: () => void;
}

async function fetchPreviewData(): Promise<PreviewResponse> {
  const response = await fetch("/api/feedback?preview=1", { cache: "no-store" });
  const result: PreviewResponse = await response.json();
  if (!response.ok) throw new Error(result.error ?? "Masukan gagal dimuat.");
  return result;
}

export default function FeedbackNotificationBell({ onOpenInbox }: FeedbackNotificationBellProps) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<PreviewItem[]>([]);
  const [total, setTotal] = useState(0);
  const [newCount, setNewCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);

  const loadPreview = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await fetchPreviewData();
      setItems(result.data ?? []);
      setTotal(result.summary?.total ?? 0);
      setNewCount(result.summary?.newCount ?? 0);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Masukan gagal dimuat.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchPreviewData()
      .then((result) => {
        if (!active) return;
        setItems(result.data ?? []);
        setTotal(result.summary?.total ?? 0);
        setNewCount(result.summary?.newCount ?? 0);
        setError("");
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Masukan gagal dimuat.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!open) return;
    function closeOnOutsideClick(event: PointerEvent) {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", closeOnOutsideClick);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  function togglePreview() {
    setOpen((current) => !current);
    if (!open) void loadPreview();
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={togglePreview}
        aria-label={t("Notifikasi masukan")}
        aria-expanded={open}
        aria-controls={panelId}
        title={t("Notifikasi masukan")}
        className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-surface-muted"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
        </svg>
        {newCount > 0 && (
          <span className="absolute -right-1 -top-1 inline-flex min-h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[9px] font-bold text-white">
            {newCount > 99 ? "99+" : newCount}
          </span>
        )}
      </button>

      {open && (
        <section id={panelId} aria-label={t("Pratinjau masukan")} className="fixed inset-x-4 top-[76px] z-[70] max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-xl border border-border bg-surface p-3 text-foreground shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:max-h-[70vh] sm:w-[min(90vw,24rem)]">
          <header className="flex items-start justify-between gap-3 border-b border-border px-1 pb-3">
            <div>
              <h2 className="text-sm font-bold">{t("Masukan terbaru")}</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {newCount} {t("masukan baru")} · {total} {t("total")}
              </p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label={t("Tutup")} className="rounded-md px-2 py-1 text-muted-foreground hover:bg-surface-muted">×</button>
          </header>

          {loading && <p className="px-1 py-4 text-sm text-muted-foreground">{t("Memuat masukan...")}</p>}
          {error && <p role="alert" className="px-1 py-4 text-sm text-danger">{t(error)}</p>}
          {!loading && !error && items.length === 0 && (
            <p className="px-1 py-4 text-sm text-muted-foreground">{t("Belum ada masukan.")}</p>
          )}
          {!loading && !error && items.length > 0 && (
            <ul className="divide-y divide-border">
              {items.map((item) => (
                <li key={item.id} className="space-y-1.5 px-1 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 truncate text-xs font-semibold">{item.user.nama} · {t(item.user.role)}</p>
                    <span className="shrink-0 rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-semibold">{t(item.status)}</span>
                  </div>
                  <p className="text-xs font-semibold text-accent-text">{t(item.kategori)}</p>
                  <p className="overflow-hidden text-xs leading-5 text-muted-foreground" style={{ display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 2 }}>
                    {item.pesan}
                  </p>
                  <p className="text-[10px] text-muted-foreground">{new Date(item.createdAt).toLocaleString()}</p>
                </li>
              ))}
            </ul>
          )}

          <button
            type="button"
            onClick={() => { setOpen(false); onOpenInbox(); }}
            className="mt-2 min-h-10 w-full rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-accent-foreground hover:bg-accent-hover"
          >
            {t("Lihat semua masukan")}
          </button>
        </section>
      )}
    </div>
  );
}
