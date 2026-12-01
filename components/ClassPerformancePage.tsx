"use client";

import Link from "next/link";
import { useLanguage } from "@/lib/i18n";
import ClassPerformancePanel from "@/components/ClassPerformancePanel";

export default function ClassPerformancePage({
  classId,
  backHref,
}: {
  classId: string;
  backHref: string;
}) {
  const { t } = useLanguage();

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 text-foreground sm:px-6 lg:px-8">
      <Link href={backHref} className="inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-accent-text">
        ← {t("Kembali")}
      </Link>
      <ClassPerformancePanel classId={classId} />
    </main>
  );
}
