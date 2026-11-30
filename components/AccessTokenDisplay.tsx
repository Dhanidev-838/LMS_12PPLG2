"use client";

import { useState } from "react";
import { useLanguage } from "@/lib/i18n";

export default function AccessTokenDisplay({ token }: { token: string }) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  async function copyToken() {
    setError("");
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(t("Gagal menyalin token. Salin token secara manual."));
    }
  }

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface-muted px-3 py-2" onClick={(event) => event.stopPropagation()}>
      <span className="text-[11px] font-semibold text-muted-foreground">{t("Token siswa")}</span>
      <code className="font-mono text-xs font-bold tracking-wider text-foreground">{token}</code>
      <button type="button" onClick={copyToken} className="cursor-pointer rounded-md border border-border bg-surface px-2 py-1 text-[11px] font-semibold text-foreground hover:bg-accent-subtle">
        {t(copied ? "Tersalin" : "Salin Token")}
      </button>
      {error && <span role="alert" className="basis-full text-xs text-danger">{error}</span>}
    </div>
  );
}
