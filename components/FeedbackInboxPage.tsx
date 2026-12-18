"use client";

import Button from "@/components/ui/Button";
import { useLanguage } from "@/lib/i18n";
import FeedbackAdminPanel from "@/components/FeedbackAdminPanel";

interface FeedbackInboxPageProps {
  onBack: () => void;
}

export default function FeedbackInboxPage({ onBack }: FeedbackInboxPageProps) {
  const { t } = useLanguage();

  return (
    <section className="space-y-5">
      <header className="flex flex-col justify-between gap-3 border-b border-border pb-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.14em] text-accent-text">{t("Tindak lanjut")}</p>
          <h1 className="mt-2 text-2xl font-bold tracking-[-.04em] text-foreground">{t("Masukan Guru dan Siswa")}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{t("Lihat masukan, balas, perbarui status, atau hapus masukan.")}</p>
        </div>
        <Button variant="outline" onClick={onBack}>{t("Kembali ke Dashboard")}</Button>
      </header>
      <FeedbackAdminPanel />
    </section>
  );
}
