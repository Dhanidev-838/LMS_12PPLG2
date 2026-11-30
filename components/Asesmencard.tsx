"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Badge from "./ui/Badge";
import DeadlineLabel from "./DeadlineLabel";
import { intlLocaleCodes, useLanguage } from "@/lib/i18n";
import TranslateContent from "./TranslateContent";
import AccessTokenDisplay from "./AccessTokenDisplay";

export interface AsesmenData {
  id: string;
  accessToken?: string;
  judul: string;
  tipe: "KUIS" | "UJIAN";
  status: "PROSES" | "SELESAI";
  durasiMenit: number | null;
  createdAt?: string;
  publishedAt?: string | null;
  deadlineAt?: string | null;
  deadlineDurationMinutes?: number | null;
  mapel?: { id?: string; nama: string } | null;
  mapelId?: string | null;
  guru?: { id: string; nama: string };
  deskripsi?: string | null;
  kelasTujuan?: { kelas: { id: string; judul: string } }[];
  _count?: { soal: number; submission: number };
  updatedAt: string;
}

interface AsesmenCardProps {
  data: AsesmenData;
  basePath?: string; // "/guru/asesmen" atau "/siswa/asesmen"
  submissionStatus?: "BELUM" | "SEDANG" | "SUDAH"; // khusus tampilan siswa
  onEdit?: (data: AsesmenData) => void;
  onSend?: (data: AsesmenData) => void;
  onDelete?: (data: AsesmenData) => void;
  onRemove?: (data: AsesmenData) => void;
}

const tipeLabel: Record<AsesmenData["tipe"], string> = {
  KUIS: "Kuis",
  UJIAN: "Ujian Online",
};

export default function AsesmenCard({ data, basePath = "/guru/asesmen", submissionStatus, onEdit, onSend, onDelete, onRemove }: AsesmenCardProps) {
  const router = useRouter();
  const { locale, t } = useLanguage();
  const [showOptions, setShowOptions] = useState(false);
  const [now, setNow] = useState<number | null>(null);
  const label = t(tipeLabel[data.tipe]);
  const isExpired = now !== null && Boolean(data.deadlineAt && new Date(data.deadlineAt).getTime() <= now);
  const canStart = !isExpired || submissionStatus === "SEDANG" || submissionStatus === "SUDAH" || !submissionStatus;

  useEffect(() => {
    const initialTick = window.setTimeout(() => setNow(Date.now()), 0);
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => {
      window.clearTimeout(initialTick);
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!showOptions) return;
    function handleOutsideClick(event: MouseEvent) {
      const target = event.target;
      if (target instanceof Element && !target.closest("[data-options-menu]")) setShowOptions(false);
    }
    document.addEventListener("click", handleOutsideClick);
    return () => document.removeEventListener("click", handleOutsideClick);
  }, [showOptions]);

  return (
    <div
      onClick={() => {
        const expiredNow = Boolean(data.deadlineAt && new Date(data.deadlineAt).getTime() <= Date.now());
        if (expiredNow && submissionStatus === "BELUM") return;
        router.push(`${basePath}/${data.id}`);
      }}
      aria-disabled={!canStart}
      className={`group overflow-hidden rounded-xl border border-border bg-surface text-foreground transition-colors duration-150 ${canStart ? "cursor-pointer hover:border-accent hover:bg-surface-muted" : "cursor-not-allowed opacity-75"}`}
    >
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-accent-subtle text-foreground">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
              <path d="M12 2l3 6 6.5.9-4.7 4.6L18 20l-6-3.4L6 20l1.2-6.5L2.5 8.9 9 8l3-6Z" />
            </svg>
          </div>

          <div className="flex items-center gap-2">
            {basePath.startsWith("/siswa") ? null : (
              <Badge tone={data.status === "SELESAI" ? "green" : "gray"}>
                {t(data.status === "SELESAI" ? "Selesai" : "Proses")}
              </Badge>
            )}
            {(onEdit || onSend || onDelete) && (
              <div className="relative" data-options-menu>
                <button
                  type="button"
                  aria-label={t("Opsi asesmen")}
                  onClick={(event) => {
                    event.stopPropagation();
                    setShowOptions((value) => !value);
                  }}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-lg font-bold text-muted-foreground hover:bg-accent-subtle"
                >
                  ⋯
                </button>
                {showOptions && (
                  <div
                    onClick={(event) => event.stopPropagation()}
                    className="absolute right-0 top-9 z-20 w-32 overflow-hidden rounded-lg border border-border bg-surface py-1 text-left shadow-md"
                  >
                    {onEdit && data.status === "PROSES" && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowOptions(false);
                          onEdit(data);
                        }}
                        className="block w-full cursor-pointer px-3 py-2 text-xs font-medium text-foreground hover:bg-accent-subtle"
                      >
                        {t("Edit")}
                      </button>
                    )}
                    {onSend && data.status === "SELESAI" && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowOptions(false);
                          onSend(data);
                        }}
                        className="block w-full cursor-pointer px-3 py-2 text-xs font-medium text-foreground hover:bg-accent-subtle"
                      >
                        {t("Kirim ke")}
                      </button>
                    )}
                    {onDelete && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowOptions(false);
                          onDelete(data);
                        }}
                        className="block w-full cursor-pointer px-3 py-2 text-xs font-medium text-danger hover:bg-danger-subtle"
                      >
                        {t("Hapus")}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
            {submissionStatus && (
              <>
                <Badge tone={submissionStatus === "SUDAH" ? "green" : "gray"}>
                  {t(submissionStatus === "SUDAH" ? "Sudah dikerjakan" : submissionStatus === "SEDANG" ? "Sedang dikerjakan" : "Belum dikerjakan")}
                </Badge>
                {onRemove && submissionStatus !== "BELUM" && (
                  <button
                    type="button"
                    aria-label={t("Reset riwayat asesmen")}
                    title={t("Reset riwayat asesmen")}
                    onClick={(event) => {
                      event.stopPropagation();
                      onRemove(data);
                    }}
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-border text-lg leading-none text-muted-foreground transition-colors hover:border-danger hover:bg-danger-subtle hover:text-danger"
                  >
                    ×
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        <TranslateContent
          text={data.judul}
          className="mt-3 block"
          textClassName="block truncate text-sm font-bold text-foreground"
        />

        {data.accessToken && <AccessTokenDisplay token={data.accessToken} />}
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Badge tone="gray">{label}</Badge>
          {data.mapel && (
            <Badge tone="brand">
              <TranslateContent text={data.mapel.nama} textClassName="inline" />
            </Badge>
          )}
          {data.durasiMenit && <span className="text-[11px] text-muted-foreground">{data.durasiMenit} {t("menit")}</span>}
        </div>

        {data.kelasTujuan && data.kelasTujuan.length > 0 && (
          <TranslateContent
            text={data.kelasTujuan.map((kt) => kt.kelas.judul).join(", ")}
            className="mt-2 block"
            textClassName="block truncate text-[11px] text-muted-foreground"
          />
        )}

        {data.createdAt && (
          <p className="mt-2 truncate text-[11px] text-muted-foreground" title={new Date(data.createdAt).toLocaleString(intlLocaleCodes[locale])}>
            {t("Dibuat:")} {new Date(data.createdAt).toLocaleString(intlLocaleCodes[locale])}
          </p>
        )}
        <DeadlineLabel
          deadlineAt={data.deadlineAt}
          publishedAt={data.publishedAt}
          fallbackStart={data.createdAt}
          durationMinutes={data.deadlineDurationMinutes}
          now={now}
          durationStartsWhen="assessment"
        />

        {data._count && (
          <div className="mt-3 flex items-center gap-3 border-t border-border pt-2.5 text-[11px] text-muted-foreground">
            <span>{data._count.soal} {t("soal")}</span>
            <span>•</span>
            <span>{data._count.submission} {t("pengumpulan")}</span>
          </div>
        )}
      </div>
    </div>
  );
}
