"use client";

import { useEffect, useState } from "react";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import { useLanguage } from "@/lib/i18n";
import { showConfirm } from "@/lib/dialog";

interface FeedbackRow {
  id: string;
  kategori: string;
  pesan: string;
  status: "BARU" | "DIPROSES" | "SELESAI";
  adminReply: string | null;
  createdAt: string;
  user: { nama: string; email: string; role: string };
}

export default function FeedbackAdminPanel() {
  const { t } = useLanguage();
  const [items, setItems] = useState<FeedbackRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [reply, setReply] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    try {
      const response = await fetch("/api/feedback", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Masukan gagal dimuat.");
      setItems(result.data ?? []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Masukan gagal dimuat.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);

  async function update(id: string, status: FeedbackRow["status"]) {
    setBusyId(id);
    setError("");
    try {
      const currentItem = items.find((item) => item.id === id);
      const response = await fetch(`/api/feedback/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, adminReply: reply[id] ?? currentItem?.adminReply ?? "" }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Feedback gagal diperbarui.");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Feedback gagal diperbarui.");
    } finally {
      setBusyId("");
    }

  }

  async function remove(id: string) {
    if (!(await showConfirm(t("Hapus masukan ini?")))) return;
    setBusyId(id);
    setError("");
    try {
      const response = await fetch(`/api/feedback/${id}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Masukan gagal dihapus.");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Masukan gagal dihapus.");
    } finally {
      setBusyId("");
    }
  }

  if (loading) return <p className="text-sm text-muted-foreground">{t("Memuat masukan...")}</p>;
  return (
    <div className="space-y-4">
      {error && <p role="alert" className="text-sm text-danger">{t(error)}</p>}
      {items.length === 0 ? <p className="text-sm text-muted-foreground">{t("Belum ada masukan.")}</p> : items.map((item) => (
        <article key={item.id} className="rounded-[var(--radius-card)] border border-border bg-surface p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-foreground">{item.user.nama}</p>
              <p className="text-xs text-muted-foreground">{item.user.email} · {item.user.role}</p>
              <p className="mt-1 text-xs text-muted-foreground">{new Date(item.createdAt).toLocaleString()}</p>
            </div>
            <Badge tone={item.status === "SELESAI" ? "green" : item.status === "DIPROSES" ? "amber" : "brand"}>
              {t(item.status)}
            </Badge>
          </div>
          <p className="mt-3 text-xs font-semibold text-accent-text">{t(item.kategori)}</p>
          <p className="mt-2 whitespace-pre-wrap text-sm text-foreground">{item.pesan}</p>
          <textarea
            value={reply[item.id] ?? item.adminReply ?? ""}
            onChange={(event) => setReply((current) => ({ ...current, [item.id]: event.target.value }))}
            rows={3}
            maxLength={2000}
            placeholder={t("Balasan admin")}
            className="mt-3 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" variant="outline" loading={busyId === item.id} onClick={() => void update(item.id, "DIPROSES")}>{t("Proses")}</Button>
            <Button size="sm" loading={busyId === item.id} onClick={() => void update(item.id, "SELESAI")}>{t("Selesaikan")}</Button>
            <Button size="sm" variant="danger" loading={busyId === item.id} onClick={() => void remove(item.id)}>{t("Hapus")}</Button>
          </div>
        </article>
      ))}
    </div>
  );
}
