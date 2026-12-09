"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import AsesmenCard, { AsesmenData } from "@/components/Asesmencard";
import ModalBuatAsesmen from "@/components/Modalbuatasesmen";
import ModalEditAsesmen from "@/components/ModalEditAsesmen";
import { showAlert, showConfirm } from "@/lib/dialog";
import { useLanguage } from "@/lib/i18n";
import BulkDeleteControls from "@/components/shared/BulkDeleteControls";

type StatusFilter = "SEMUA" | "PROSES" | "SELESAI";

export function AsesmenManager() {
  const router = useRouter();
  const { t } = useLanguage();
  const basePath = "/guru/asesmen";
  const [asesmenList, setAsesmenList] = useState<AsesmenData[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("SEMUA");
  const [showModal, setShowModal] = useState(false);
  const [visibleGroups, setVisibleGroups] = useState<Record<string, boolean>>({
    "hari-ini": true,
    "tiga-bulan": true,
    history: true,
  });
  const [editingAsesmen, setEditingAsesmen] = useState<AsesmenData | null>(null);
  const [sendingAsesmen, setSendingAsesmen] = useState<AsesmenData | null>(null);

  useEffect(() => {
    loadAsesmen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  async function loadAsesmen() {
    setLoading(true);
    try {
      const qs = statusFilter !== "SEMUA" ? `?status=${statusFilter}` : "";
      const res = await fetch(`/api/asesmen${qs}`);
      const data = await res.json();
      setAsesmenList(data.data ?? []);
    } catch {
    } finally {
      setLoading(false);
    }
  }

  function handleSuccess(asesmenId: string) {
    router.push(`${basePath}/${asesmenId}`);
  }

  function handleSendSuccess() {
    setSendingAsesmen(null);
    loadAsesmen();
  }

  async function handleDeleteAsesmen(asesmen: AsesmenData) {
    if (!(await showConfirm(t('Hapus asesmen "{judul}"? Data soal dan pengumpulan juga akan dihapus.').replace("{judul}", asesmen.judul)))) return;

    const res = await fetch(`/api/asesmen/${asesmen.id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      await showAlert(t(data?.error ?? "Asesmen gagal dihapus."));
      return;
    }

    loadAsesmen();
  }

  const sekarang = new Date();
  const awalPeriodeSekarang = new Date(sekarang);
  awalPeriodeSekarang.setMonth(awalPeriodeSekarang.getMonth() - 3);
  const awalPeriodeSebelumnya = new Date(sekarang);
  awalPeriodeSebelumnya.setMonth(awalPeriodeSebelumnya.getMonth() - 6);
  const tanggalAsesmen = (asesmen: AsesmenData) => new Date(asesmen.createdAt ?? asesmen.updatedAt);
  const kelompok = [
    {
      key: "hari-ini",
      judul: t("Asesmen Hari Ini"),
      data: asesmenList.filter((asesmen) => tanggalAsesmen(asesmen) >= awalPeriodeSekarang),
    },
    {
      key: "tiga-bulan",
      judul: t("3 Bulan Terakhir"),
      data: asesmenList.filter((asesmen) => {
        const tanggal = tanggalAsesmen(asesmen);
        return tanggal >= awalPeriodeSebelumnya && tanggal < awalPeriodeSekarang;
      }),
    },
    {
      key: "history",
      judul: t("Riwayat Asesmen"),
      data: asesmenList.filter((asesmen) => tanggalAsesmen(asesmen) < awalPeriodeSebelumnya),
    },
  ];

  function renderAsesmenCards(data: AsesmenData[]) {
    const kelompokTipe = [
      { judul: t("Kuis"), data: data.filter((asesmen) => asesmen.tipe === "KUIS") },
      { judul: t("Ujian Online"), data: data.filter((asesmen) => asesmen.tipe === "UJIAN") },
    ];
    return (
      <div className="space-y-5">
        {kelompokTipe.map((group) => group.data.length > 0 && (
          <div key={group.judul}>
            <p className="mb-3 text-xs font-bold uppercase tracking-wide text-muted-foreground">{group.judul}</p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {group.data.map((asesmen) => (
                <AsesmenCard key={asesmen.id} data={asesmen} basePath={basePath} onEdit={setEditingAsesmen} onSend={setSendingAsesmen} onDelete={handleDeleteAsesmen} />
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          {(["SEMUA", "PROSES", "SELESAI"] as StatusFilter[]).map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                statusFilter === s
                  ? "border-accent bg-[#6B85F6] text-white"
                  : "border-border text-muted-foreground hover:bg-[#6B85F6]/10"
              }`}
            >
              {t(s === "SEMUA" ? "Semua" : s === "PROSES" ? "Proses" : "Selesai")}
            </button>
          ))}
        </div>
        <Button onClick={() => setShowModal(true)}>+ {t("Buat Asesmen")}</Button>
      </div>

      <BulkDeleteControls resources={["asesmen"]} onComplete={() => void loadAsesmen()} />
      {loading ? (
        <p className="mt-4 text-sm text-muted-foreground">{t("Memuat...")}</p>
      ) : asesmenList.length === 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">{t("Belum ada asesmen dibuat.")}</p>
      ) : (
        <div className="mt-6 space-y-5">
          {kelompok.map((group) => group.data.length > 0 && (
            <section key={group.key} className="rounded-[var(--radius-card)] border border-border bg-surface p-4 sm:p-5">
              <button
                type="button"
                onClick={() => setVisibleGroups((current) => ({ ...current, [group.key]: !current[group.key] }))}
                className="flex w-full cursor-pointer items-center justify-between text-left"
              >
                <span className="text-sm font-bold text-foreground">{group.judul}</span>
                <svg viewBox="0 0 24 24" fill="none" stroke="#64748B" strokeWidth="2" className={`h-4 w-4 transition-transform ${visibleGroups[group.key] ? "rotate-180" : ""}`}>
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
              {visibleGroups[group.key] && <div className="mt-5">{renderAsesmenCards(group.data)}</div>}
            </section>
          ))}
        </div>
      )}

      <ModalBuatAsesmen open={showModal} onClose={() => setShowModal(false)} onSuccess={handleSuccess} />
      <ModalEditAsesmen
        open={!!editingAsesmen}
        onClose={() => setEditingAsesmen(null)}
        onSuccess={loadAsesmen}
        initialData={editingAsesmen ? { ...editingAsesmen, mapelId: editingAsesmen.mapelId ?? editingAsesmen.mapel?.id ?? null } : null}
      />
      <ModalBuatAsesmen
        open={!!sendingAsesmen}
        onClose={() => setSendingAsesmen(null)}
        onSuccess={handleSendSuccess}
        initialSumber="EXISTING"
        initialAsesmenId={sendingAsesmen?.id}
      />
    </div>
  );
}

export default function GuruAsesmenPage() {
  return <AsesmenManager />;
}