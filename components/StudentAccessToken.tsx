"use client";

import { FormEvent, useState } from "react";
import { useLanguage } from "@/lib/i18n";

type ResourceType = "MATERI" | "TUGAS" | "ASESMEN";

export default function StudentAccessToken({
  type,
  onUnlocked,
}: {
  type: ResourceType;
  onUnlocked: () => void;
}) {
  const { t } = useLanguage();
  const [token, setToken] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/siswa/akses-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, token }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(t(payload.error ?? "Token tidak valid."));
        return;
      }
      setToken("");
      setMessage(t(payload.message ?? "Akses berhasil ditambahkan."));
      onUnlocked();
    } catch {
      setError(t("Gagal memeriksa token. Coba lagi."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2 rounded-[var(--radius-card)] border border-border bg-surface p-4 sm:flex-row sm:items-end">
      <label className="min-w-0 flex-1 text-xs font-semibold text-muted-foreground">
        {t("Punya token? Masukkan di sini")}
        <input
          value={token}
          onChange={(event) => setToken(event.target.value.toUpperCase())}
          maxLength={32}
          autoComplete="off"
          spellCheck={false}
          className="mt-1 min-h-10 w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-sm font-normal text-foreground outline-none focus:border-accent"
          placeholder={t("Masukkan token akses")}
          required
        />
      </label>
      <button type="submit" disabled={submitting || !token.trim()} className="min-h-10 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">
        {submitting ? t("Memeriksa...") : t("Buka dengan Token")}
      </button>
      {(error || message) && (
        <p role={error ? "alert" : "status"} className={`text-xs sm:basis-full ${error ? "text-danger" : "text-green-700"}`}>
          {error || message}
        </p>
      )}
    </form>
  );
}
