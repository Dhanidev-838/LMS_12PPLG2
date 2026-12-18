"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Badge from "./ui/Badge";
import Button from "./ui/Button";
import Modal from "./ui/Modal";
import { showConfirm } from "@/lib/dialog";
import DeadlineLabel from "./DeadlineLabel";
import { intlLocaleCodes, useLanguage } from "@/lib/i18n";
import TranslateContent from "./TranslateContent";
import AccessTokenDisplay from "./AccessTokenDisplay";

interface LampiranTugas {
  id: string;
  tipe: "FILE" | "LINK" | "VIDEO";
  url: string;
  judul: string | null;
  thumbnail: string | null;
}
interface Author {
  id: string;
  nama: string;
  fotoProfil: string | null;
  role: string;
}

export interface TugasData {
  id: string;
  accessToken?: string;
  judul: string;
  isi: string | null;
  createdAt: string;
  publishedAt?: string | null;
  deadlineAt?: string | null;
  deadlineDurationMinutes?: number | null;
  guru: Author;
  mapelId?: string | null;
  mapel?: { nama: string } | null;
  lampiran: LampiranTugas[];
  kelasTujuan?: { kelas: { id: string; judul: string } }[];
  statusSubmission?: "BELUM" | "SUDAH"; // khusus response buat siswa
  _count?: { submission: number };
}

interface SubmissionLampiran {
  id: string;
  tipe: "FILE" | "LINK";
  url: string;
  judul: string | null;
}
interface SubmissionData {
  id: string;
  siswa: { id: string; nama: string; fotoProfil: string | null; kelasReferensi: { label: string } | null };
  lampiran: SubmissionLampiran[];
  submittedAt: string | null;
  status: string;
  nilai: number | null;
  feedback: string | null;
}

interface TugasCardProps {
  data: TugasData;
  currentUserId: string;
  role: "GURU" | "SISWA" | "ADMIN" | "SUPER_ADMIN" | "KEPSEK" | "KURIKULUM";
  onSubmissionChanged?: () => void;
  onEdit?: (tugas: TugasData) => void;
  onDelete?: (id: string) => void;
  onSend?: (tugas: TugasData) => void;
}

export default function TugasCard({ data, currentUserId, role, onSubmissionChanged, onEdit, onDelete, onSend }: TugasCardProps) {
  const router = useRouter();
  const { locale, t } = useLanguage();
  const [now, setNow] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [submissions, setSubmissions] = useState<SubmissionData[] | null>(null);
  const [detailError, setDetailError] = useState("");
  const [hasMore, setHasMore] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [gradeDrafts, setGradeDrafts] = useState<Record<string, { nilai: string; feedback: string }>>({});
  const [savingGradeId, setSavingGradeId] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<{ url: string; title: string } | null>(null);

  const [uploading, setUploading] = useState(false);
  const [pendingLampiran, setPendingLampiran] = useState<{ tipe: "FILE" | "LINK"; url: string; judul?: string }[]>([]);
  const [linkInput, setLinkInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deletingSubmissionId, setDeletingSubmissionId] = useState<string | null>(null);
  const [openOptionsId, setOpenOptionsId] = useState<string | null>(null);

  useEffect(() => {
    if (!openOptionsId) return;
    function handleOutsideClick(event: MouseEvent) {
      const target = event.target;
      if (target instanceof Element && !target.closest("[data-options-menu]")) setOpenOptionsId(null);
    }
    document.addEventListener("click", handleOutsideClick);
    return () => document.removeEventListener("click", handleOutsideClick);
  }, [openOptionsId]);
  const [editingSubmission, setEditingSubmission] = useState(false);
  const [submissionStatus, setSubmissionStatus] = useState<"BELUM" | "SUDAH">(data.statusSubmission ?? "BELUM");

  const isParticipant = role === "SISWA";
  const isOwner = role === "GURU" && data.guru.id === currentUserId;
  const canDelete = isOwner || role === "SUPER_ADMIN";
  const isDeadlineExpired = now !== null && Boolean(data.deadlineAt && new Date(data.deadlineAt).getTime() <= now);

  useEffect(() => {
    const initialTick = window.setTimeout(() => setNow(Date.now()), 0);
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => {
      window.clearTimeout(initialTick);
      window.clearInterval(timer);
    };
  }, []);

  function isImageUrl(url: string) {
    return /\.(png|jpe?g|gif|webp|bmp|svg)(?:[?#]|$)/i.test(url);
  }

  async function fetchDetail(page = 1, append = false) {
    if (append) setLoadingMore(true);
    else setLoadingDetail(true);
    setDetailError("");
    try {
      const res = await fetch(`/api/tugas/${data.id}/submissions?page=${page}&limit=20`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Jawaban tugas gagal dimuat.");
      const rows = (json.data ?? []) as SubmissionData[];
      setSubmissions((current) => append ? [...(current ?? []), ...rows] : rows);
      setHasMore(Boolean(json.pagination?.hasMore));
      setCurrentPage(page);
      setGradeDrafts((current) => {
        const next = { ...current };
        rows.forEach((submission) => {
          if (!next[submission.id]) {
            next[submission.id] = {
              nilai: submission.nilai?.toString() ?? "",
              feedback: submission.feedback ?? "",
            };
          }
        });
        return next;
      });
    } catch (cause) {
      setDetailError(cause instanceof Error ? cause.message : "Jawaban tugas gagal dimuat.");
    } finally {
      if (append) setLoadingMore(false);
      else setLoadingDetail(false);
    }
  }

  function handleToggleExpand() {
    const willOpen = !expanded;
    setExpanded(willOpen);
    if (willOpen && submissions === null) void fetchDetail();
  }

  async function handleSaveGrade(submissionId: string) {
    const draft = gradeDrafts[submissionId];
    if (!draft) return;
    const nilai = Number(draft.nilai);
    if (!Number.isFinite(nilai) || nilai < 0 || nilai > 100) {
      setDetailError(t("Nilai harus berupa angka 0 sampai 100."));
      return;
    }
    setSavingGradeId(submissionId);
    setDetailError("");
    try {
      const response = await fetch(`/api/tugas/${data.id}/submissions/${submissionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nilai, feedback: draft.feedback }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Penilaian gagal disimpan.");
      const updated = result.data as SubmissionData;
      setSubmissions((current) => current?.map((submission) => submission.id === submissionId ? updated : submission) ?? []);
      onSubmissionChanged?.();
    } catch (cause) {
      setDetailError(cause instanceof Error ? cause.message : "Penilaian gagal disimpan.");
    } finally {
      setSavingGradeId(null);
    }
  }

  async function handleUploadFile(file: File) {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload?kategori=tugas", { method: "POST", body: fd });
      const json = await res.json();
      if (res.ok) setPendingLampiran((prev) => [...prev, { tipe: "FILE", url: json.url, judul: file.name }]);
    } finally {
      setUploading(false);
    }
  }

  function handleAddLink() {
    const url = linkInput.trim();
    if (!isValidLink(url)) return;
    setPendingLampiran((prev) => [...prev, { tipe: "LINK", url }]);
    setLinkInput("");
  }

  function isValidLink(value: string) {
    try {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch {
      return false;
    }
  }

  function handleRemovePending(i: number) {
    setPendingLampiran((prev) => prev.filter((_, idx) => idx !== i));
  }

  function handleEditSubmission() {
    const ownSubmission = submissions?.find((submission) => submission.siswa.id === currentUserId);
    if (!ownSubmission) return;
    setPendingLampiran(ownSubmission.lampiran.map((lampiran) => ({ tipe: lampiran.tipe, url: lampiran.url, judul: lampiran.judul ?? undefined })));
    setEditingSubmission(true);
  }

  async function handleDeleteSubmission() {
    if (!(await showConfirm(t("Hapus jawaban tugas ini?")))) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/tugas/${data.id}/kirim-ke-kelas/submit`, { method: "DELETE" });
      if (res.ok) {
        setSubmissions((prev) => prev?.filter((submission) => submission.siswa.id !== currentUserId) ?? []);
        setPendingLampiran([]);
        setEditingSubmission(false);
        setSubmissionStatus("BELUM");
        onSubmissionChanged?.();
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteStudentSubmission(submissionId: string, nama: string) {
    if (!(await showConfirm(t("Hapus jawaban {nama}? Siswa dapat mengerjakan tugas ini kembali.").replace("{nama}", nama)))) return;
    setDeletingSubmissionId(submissionId);
    try {
      const res = await fetch(`/api/tugas/${data.id}/kirim-ke-kelas/submit?submissionId=${submissionId}`, { method: "DELETE" });
      if (res.ok) {
        setSubmissions((prev) => prev?.filter((submission) => submission.id !== submissionId) ?? []);
        onSubmissionChanged?.();
      }
    } finally {
      setDeletingSubmissionId(null);
    }
  }

  async function handleSubmitJawaban() {
    if (pendingLampiran.length === 0) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/tugas/${data.id}/kirim-ke-kelas/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lampiran: pendingLampiran }),
      });
      if (res.ok) {
        setPendingLampiran([]);
        setEditingSubmission(false);
        setSubmissionStatus("SUDAH");
        await fetchDetail();
        onSubmissionChanged?.();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <article className="rounded-xl border border-border bg-surface p-4 text-foreground transition-colors hover:border-accent">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg bg-accent-subtle text-xs font-bold text-accent-text">
            {data.guru.fotoProfil ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={data.guru.fotoProfil} alt={data.guru.nama} className="h-full w-full object-cover" />
            ) : (
              data.guru.nama.charAt(0)
            )}
          </div>
          <div>
            <p className="text-sm font-bold text-foreground">{data.guru.nama}</p>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone="brand">{t("Tugas")}</Badge>
              {data.mapel && (
                <Badge tone="gray">
                  <TranslateContent text={data.mapel.nama} textClassName="inline" />
                </Badge>
              )}
              <span className="text-[11px] text-muted-foreground">
                {new Date(data.createdAt).toLocaleDateString(intlLocaleCodes[locale], { day: "numeric", month: "short" })}
              </span>
            </div>
          </div>
        </div>

        {(isOwner || role === "SUPER_ADMIN") && (
          <div className="relative flex-shrink-0" data-options-menu>
            <button type="button" aria-label={t("Opsi tugas")} onClick={() => setOpenOptionsId((value) => value === "tugas" ? null : "tugas")} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-lg font-bold text-muted-foreground hover:bg-accent-subtle">⋯</button>
            {openOptionsId === "tugas" && (
              <div className="absolute right-0 top-9 z-20 w-32 overflow-hidden rounded-lg border border-border bg-surface py-1 shadow-md">
                {isOwner && (
                  <>
                    <button type="button" onClick={() => { setOpenOptionsId(null); onSend?.(data); }} className="block w-full cursor-pointer px-3 py-2 text-left text-xs font-medium text-foreground hover:bg-accent-subtle">{t("Kirim ke")}</button>
                    <button type="button" onClick={() => { setOpenOptionsId(null); onEdit?.(data); }} className="block w-full cursor-pointer px-3 py-2 text-left text-xs font-medium text-foreground hover:bg-accent-subtle">{t("Edit")}</button>
                  </>
                )}
                {canDelete && <button type="button" onClick={() => { setOpenOptionsId(null); onDelete?.(data.id); }} className="block w-full cursor-pointer px-3 py-2 text-left text-xs font-medium text-danger hover:bg-danger-subtle">{t("Hapus")}</button>}
              </div>
            )}
          </div>
        )}
        {isParticipant && (
          <Badge tone={submissionStatus === "SUDAH" ? "green" : "gray"}>
            {t(submissionStatus === "SUDAH" ? "Sudah dikerjakan" : "Belum dikerjakan")}
          </Badge>
        )}
      </div>

      {data.accessToken && <AccessTokenDisplay token={data.accessToken} />}
      <TranslateContent
        text={data.judul}
        className="mt-4 block border-t border-border pt-4"
        textClassName="block break-words text-sm font-bold text-foreground"
      />
      {data.isi && (
        <TranslateContent
          text={data.isi}
          className="mt-1 block"
          textClassName="block whitespace-pre-wrap break-words text-sm text-foreground"
        />
      )}
      <DeadlineLabel
        deadlineAt={data.deadlineAt}
        publishedAt={data.publishedAt}
        fallbackStart={data.createdAt}
        durationMinutes={data.deadlineDurationMinutes}
        now={now}
        durationStartsWhen="task"
      />

      {data.lampiran.length > 0 && (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {data.lampiran.map((l) => (
            <a
              key={l.id}
              href={isImageUrl(l.url) ? undefined : l.url}
              target={isImageUrl(l.url) ? undefined : "_blank"}
              rel={isImageUrl(l.url) ? undefined : "noopener noreferrer"}
              download={l.tipe === "FILE" ? l.judul || undefined : undefined}
              onClick={isImageUrl(l.url) ? (e) => { e.preventDefault(); setPreviewImage({ url: l.url, title: l.judul || t("Preview gambar") }); } : undefined}
              className="attachment-item group flex min-w-0 items-center gap-3 rounded-lg border border-border bg-surface p-3 transition-colors duration-150 hover:border-accent hover:bg-surface-muted"
            >
              <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-accent-subtle text-foreground">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
                  {l.tipe === "LINK" ? (
                    <path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" />
                  ) : (
                    <path d="M6 3h8l4 4v14H6zM14 3v5h5M9 13h6M9 17h4" />
                  )}
                </svg>
              </span>
              <span className="min-w-0 flex-1">
                <span className="attachment-title block truncate text-xs font-semibold text-foreground">
                  {l.judul || t(l.tipe === "LINK" ? "Link materi tugas" : "File materi tugas")}
                </span>
                <span className="attachment-meta mt-0.5 block truncate text-[11px] text-muted-foreground">
                  {l.tipe === "LINK" ? l.url : t("Lampiran file")}
                </span>
              </span>
              <span className="attachment-action flex-shrink-0 text-[11px] font-semibold text-foreground group-hover:underline">
                {isImageUrl(l.url) ? t("Lihat") : l.tipe === "FILE" ? t("Unduh") : t("Buka")}
              </span>
            </a>
          ))}
        </div>
      )}

      <button onClick={handleToggleExpand} className="mt-3 min-h-10 cursor-pointer text-xs font-medium text-foreground underline-offset-4 hover:underline">
        {data._count?.submission ?? submissions?.length ?? 0} {t("kumpulan jawaban")} {expanded ? "▲" : "▼"}
      </button>

      {expanded && (
        <div className="mt-3 space-y-3 border-t border-border pt-3">
          {loadingDetail && <p className="text-xs text-muted-foreground">{t("Memuat...")}</p>}
          {detailError && <p role="alert" className="text-xs font-medium text-danger">{t(detailError)}</p>}

          {/* upload jawaban -- cuma siswa, cuma lampiran (file/link), gak ada input teks */}
          {isParticipant && isDeadlineExpired && (
            <p className="rounded-lg border border-danger/30 bg-danger-subtle p-3 text-xs font-medium text-danger">
              {t("Deadline lewat. Pengumpulan baru tidak dapat dilakukan.")}
            </p>
          )}
          {isParticipant && !isDeadlineExpired && (
            <div className="student-upload-box rounded-lg border border-dashed border-border bg-surface p-3">
              <p className="mb-2 text-xs font-semibold text-foreground">{t(editingSubmission ? "Edit Jawaban Tugas" : "Jawab Tugas (lampirkan file/pdf/link)")}</p>
              <div className="flex flex-wrap items-center gap-2">
                <label className="student-upload-label inline-flex min-h-10 cursor-pointer items-center rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-accent-subtle">
                  {uploading ? t("Mengunggah...") : `+ ${t("Upload File")}`}
                  <input
                    type="file"
                    className="hidden"
                    disabled={uploading}
                    onChange={(e) => e.target.files?.[0] && handleUploadFile(e.target.files[0])}
                  />
                </label>
                <input
                  value={linkInput}
                  onChange={(e) => setLinkInput(e.target.value)}
                  placeholder={t("atau tempel link...")}
                  className="student-upload-input min-w-[140px] flex-1 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface placeholder:text-muted-foreground"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleAddLink}
                  disabled={!isValidLink(linkInput.trim())}
                >
                  {`+ ${t("Link")}`}
                </Button>
              </div>

              {pendingLampiran.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {pendingLampiran.map((f, i) => (
                    <Badge key={i} tone="brand" className="flex items-center gap-1">
                      {f.judul || f.url}
                      <button type="button" onClick={() => handleRemovePending(i)} className="cursor-pointer hover:text-danger">
                        ×
                      </button>
                    </Badge>
                  ))}
                </div>
              )}

              <Button
                type="button"
                size="sm"
                className="mt-2"
                loading={submitting}
                disabled={pendingLampiran.length === 0}
                onClick={handleSubmitJawaban}
              >
                {t(editingSubmission ? "Simpan Perubahan" : "Kumpulkan Tugas")}
              </Button>
              {editingSubmission && (
                <button
                  type="button"
                  onClick={() => { setPendingLampiran([]); setEditingSubmission(false); }}
                  className="ml-2 cursor-pointer text-xs font-medium text-muted-foreground hover:underline"
                >
                  {t("Batal")}
                </button>
              )}
            </div>
          )}

          {/* daftar semua jawaban -- visible ke sekelas, beda dari Asesmen yang private */}
          {submissions?.map((s) => (
            <div key={s.id} className="flex items-start gap-2">
              <button
                onClick={() => router.push(`/profil/${s.siswa.id}`)}
                className="flex h-7 w-7 flex-shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full bg-surface-muted text-[10px] font-bold text-muted-foreground"
              >
                {s.siswa.fotoProfil ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={s.siswa.fotoProfil} alt={s.siswa.nama} className="h-full w-full object-cover" />
                ) : (
                  s.siswa.nama.charAt(0)
                )}
              </button>
              <div className="relative flex-1 rounded-lg border border-border bg-surface-muted p-2.5" data-options-menu>
                {(role === "GURU" || (isParticipant && !isDeadlineExpired && s.siswa.id === currentUserId)) && (
                  <div className="absolute right-2 top-2" data-options-menu>
                    <button
                      type="button"
                      aria-label={t("Opsi jawaban")}
                      onClick={() => setOpenOptionsId((value) => value === `jawaban-${s.id}` ? null : `jawaban-${s.id}`)}
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-base font-bold text-muted-foreground hover:bg-accent-subtle"
                    >
                      ⋯
                    </button>
                    {openOptionsId === `jawaban-${s.id}` && (
                      <div className="absolute right-0 top-8 z-20 w-44 overflow-hidden rounded-lg border border-border bg-surface py-1 shadow-md">
                        {isParticipant ? (
                          <>
                            <button type="button" onClick={() => { setOpenOptionsId(null); handleEditSubmission(); }} className="block w-full cursor-pointer px-3 py-2 text-left text-xs font-medium text-foreground hover:bg-accent-subtle">{t("Edit Jawaban")}</button>
                            <button type="button" onClick={() => { setOpenOptionsId(null); void handleDeleteSubmission(); }} disabled={submitting} className="block w-full cursor-pointer px-3 py-2 text-left text-xs font-medium text-danger hover:bg-danger-subtle disabled:opacity-50">{t("Hapus Jawaban")}</button>
                          </>
                        ) : (
                          <button type="button" onClick={() => { setOpenOptionsId(null); void handleDeleteStudentSubmission(s.id, s.siswa.nama); }} disabled={deletingSubmissionId === s.id} className="block w-full cursor-pointer px-3 py-2 text-left text-xs font-medium text-danger hover:bg-danger-subtle disabled:opacity-50">{t("Hapus Jawaban Siswa")}</button>
                        )}
                      </div>
                    )}
                  </div>
                )}
                <button
                  onClick={() => router.push(`/profil/${s.siswa.id}`)}
                  className="cursor-pointer text-xs font-bold text-foreground hover:underline"
                >
                  {s.siswa.id === currentUserId ? t("Anda") : s.siswa.nama}
                </button>
                <span className="ml-2 text-[11px] font-medium text-muted-foreground">
                  {s.siswa.kelasReferensi?.label ?? t("Kelas belum diatur")}
                </span>
                {s.submittedAt && (
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {t("Dikumpulkan")} {new Date(s.submittedAt).toLocaleString(intlLocaleCodes[locale], {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                )}
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {s.lampiran.map((l) => (
                    <a
                      key={l.id}
                      href={isImageUrl(l.url) ? undefined : l.url}
                      target={isImageUrl(l.url) ? undefined : "_blank"}
                      rel={isImageUrl(l.url) ? undefined : "noopener noreferrer"}
                      download={l.tipe === "FILE" ? l.judul || undefined : undefined}
                      onClick={isImageUrl(l.url) ? (e) => { e.preventDefault(); setPreviewImage({ url: l.url, title: l.judul || t("Preview gambar") }); } : undefined}
                      className="attachment-item group flex min-w-0 items-center gap-3 rounded-lg border border-border bg-surface p-3 transition-colors duration-150 hover:border-accent hover:bg-surface-muted"
                    >
                      <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-accent-subtle text-foreground">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
                          {l.tipe === "LINK" ? (
                            <path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" />
                          ) : (
                            <path d="M6 3h8l4 4v14H6zM14 3v5h5M9 13h6M9 17h4" />
                          )}
                        </svg>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="attachment-title block truncate text-xs font-semibold text-foreground">
                          {l.judul || t(l.tipe === "LINK" ? "Link jawaban siswa" : "File jawaban siswa")}
                        </span>
                        <span className="attachment-meta mt-0.5 block truncate text-[11px] text-muted-foreground">
                          {l.tipe === "LINK" ? l.url : t("Lampiran file")}
                        </span>
                      </span>
                      <span className="attachment-action flex-shrink-0 text-[11px] font-semibold text-foreground group-hover:underline">
                        {isImageUrl(l.url) ? t("Lihat") : l.tipe === "FILE" ? t("Unduh") : t("Buka")}
                      </span>
                    </a>
                  ))}
                </div>
                {role === "GURU" && isOwner && (
                  <div className="mt-3 rounded-lg border border-border bg-surface p-3">
                    <p className="text-xs font-semibold text-foreground">{t("Penilaian tugas")}</p>
                    <div className="mt-2 grid gap-2 sm:grid-cols-[7rem_1fr_auto] sm:items-end">
                      <label className="text-xs font-semibold text-muted-foreground">
                        {t("Nilai")}
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={gradeDrafts[s.id]?.nilai ?? ""}
                          onChange={(event) => setGradeDrafts((current) => ({
                            ...current,
                            [s.id]: { ...(current[s.id] ?? { nilai: "", feedback: "" }), nilai: event.target.value },
                          }))}
                          className="mt-1 min-h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground"
                        />
                      </label>
                      <label className="text-xs font-semibold text-muted-foreground">
                        {t("Feedback")}
                        <textarea
                          rows={2}
                          maxLength={1000}
                          value={gradeDrafts[s.id]?.feedback ?? ""}
                          onChange={(event) => setGradeDrafts((current) => ({
                            ...current,
                            [s.id]: { ...(current[s.id] ?? { nilai: "", feedback: "" }), feedback: event.target.value },
                          }))}
                          className="mt-1 min-h-10 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground"
                        />
                      </label>
                      <Button size="sm" loading={savingGradeId === s.id} onClick={() => void handleSaveGrade(s.id)}>
                        {t("Simpan Nilai")}
                      </Button>
                    </div>
                  </div>
                )}
                {role !== "GURU" && s.status === "DINILAI" && s.nilai !== null && (
                  <p className="mt-2 text-xs font-semibold text-success">{t("Nilai")}: {s.nilai}{s.feedback ? ` · ${s.feedback}` : ""}</p>
                )}
              </div>
            </div>
          ))}

          {!loadingDetail && submissions?.length === 0 && (
            <p className="text-xs text-muted-foreground">{t("Belum ada yang mengumpulkan.")}</p>
          )}
          {hasMore && (
            <Button type="button" size="sm" variant="outline" loading={loadingMore} onClick={() => void fetchDetail(currentPage + 1, true)}>
              {t("Muat jawaban berikutnya")}
            </Button>
          )}
        </div>
      )}

      <Modal open={!!previewImage} onClose={() => setPreviewImage(null)} title={previewImage?.title ?? t("Preview gambar")} maxWidth="max-w-4xl">
        {previewImage && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={previewImage.url} alt={previewImage.title} className="mx-auto max-h-[70vh] w-auto max-w-full object-contain" />
        )}
      </Modal>
    </article>
  );
}
