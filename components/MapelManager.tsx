"use client";

import { useCallback, useEffect, useState } from "react";
import Button from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import { showConfirm } from "@/lib/dialog";
import { intlLocaleCodes, useLanguage } from "@/lib/i18n";
import TranslateContent from "@/components/TranslateContent";
import BulkImportDialog from "@/components/BulkImportDialog";

type MapelAssignment = {
  guru: { id: string; nama: string };
  kelas: { id: string; judul: string; kelasReferensi: { label: string } | null };
};
export type MapelManagerItem = {
  id: string;
  nama: string;
  _count: { kelasGuruMapel: number; asesmen: number; tugas: number; materi: number };
  kelasGuruMapel?: MapelAssignment[];
};
type Mapel = MapelManagerItem;
type GuruOption = { id: string; nama: string };
type KelasOption = { id: string; judul: string; kelasReferensi: { label: string } | null };

interface MapelManagerProps {
  readOnly?: boolean;
  initialItems?: MapelManagerItem[];
}

interface AssignmentModalData {
  guruId: string;
  kelasIds: string[];
  guruList: GuruOption[];
  kelasList: KelasOption[];
};

async function fetchMapelList(): Promise<Mapel[]> {
  const response = await fetch("/api/mapel", { cache: "no-store" });
  const result: { data?: Mapel[]; error?: string } = await response.json();
  if (!response.ok) throw new Error(result.error ?? "Gagal memuat mapel.");
  if (!Array.isArray(result.data)) throw new Error("Daftar mapel tidak valid.");
  return result.data;
}

export default function MapelManager({ readOnly = false, initialItems }: MapelManagerProps) {
  const { t, locale } = useLanguage();
  const [managedItems, setManagedItems] = useState<Mapel[]>([]);
  const items = initialItems ?? managedItems;
  const [loading, setLoading] = useState(initialItems === undefined);
  const [busy, setBusy] = useState(false);
  const [newMapelName, setNewMapelName] = useState("");
  const [editingItem, setEditingItem] = useState<Mapel | null>(null);
  const [editMapelName, setEditMapelName] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [editError, setEditError] = useState("");
  const [assigningMapel, setAssigningMapel] = useState<Mapel | null>(null);
  const [assignmentData, setAssignmentData] = useState<AssignmentModalData>({
    guruId: "",
    kelasIds: [],
    guruList: [],
    kelasList: [],
  });
  const [assignmentLoading, setAssignmentLoading] = useState(false);
  const [assignmentBusy, setAssignmentBusy] = useState(false);
  const [assignmentError, setAssignmentError] = useState("");
  const [showBulkImport, setShowBulkImport] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setManagedItems(await fetchMapelList());
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Gagal memuat mapel.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialItems !== undefined) return;
    let active = true;
    fetchMapelList()
      .then((data) => {
        if (active) {
          setManagedItems(data);
          setError("");
        }
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Gagal memuat mapel.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [initialItems]);

  useEffect(() => {
    if (!assigningMapel) return;
    let active = true;
    Promise.all([
      fetch("/api/akun?role=GURU", { cache: "no-store" }),
      fetch("/api/kelas", { cache: "no-store" }),
    ])
      .then(async ([guruResponse, kelasResponse]) => {
        const [guruResult, kelasResult] = await Promise.all([guruResponse.json(), kelasResponse.json()]);
        if (!guruResponse.ok) throw new Error(guruResult.error ?? "Gagal memuat daftar guru.");
        if (!kelasResponse.ok) throw new Error(kelasResult.error ?? "Gagal memuat daftar kelas.");
        if (!Array.isArray(guruResult.data)) throw new Error("Daftar guru tidak valid.");
        if (!Array.isArray(kelasResult.data)) throw new Error("Daftar kelas tidak valid.");
        if (active) {
          setAssignmentData({
            guruId: "",
            kelasIds: [],
            guruList: guruResult.data,
            kelasList: kelasResult.data,
          });
        }
      })
      .catch((cause: unknown) => {
        if (active) setAssignmentError(cause instanceof Error ? cause.message : "Gagal memuat data penugasan.");
      })
      .finally(() => {
        if (active) setAssignmentLoading(false);
      });

    return () => { active = false; };
  }, [assigningMapel]);

  async function createMapel(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/mapel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nama: newMapelName }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Gagal menambahkan mapel.");
      setNewMapelName("");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Gagal menambahkan mapel.");
    } finally {
      setBusy(false);
    }
  }

  async function updateMapel(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingItem) return;
    setBusy(true);
    setEditError("");
    try {
      const response = await fetch(`/api/mapel/${editingItem.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nama: editMapelName }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Gagal memperbarui mapel.");
      setEditingItem(null);
      setEditMapelName("");
      await refresh();
    } catch (cause) {
      setEditError(cause instanceof Error ? cause.message : "Gagal memperbarui mapel.");
    } finally {
      setBusy(false);
    }
  }

  function closeEditModal() {
    if (busy) return;
    setEditingItem(null);
    setEditMapelName("");
    setEditError("");
  }

  function toggleKelas(kelasId: string) {
    setAssignmentData((current) => ({
      ...current,
      kelasIds: current.kelasIds.includes(kelasId)
        ? current.kelasIds.filter((id) => id !== kelasId)
        : [...current.kelasIds, kelasId],
    }));
  }

  async function assignTeacher(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!assigningMapel) return;
    setAssignmentError("");
    if (!assignmentData.guruId || assignmentData.kelasIds.length === 0) {
      setAssignmentError(t("Pilih guru dan minimal satu kelas rombel."));
      return;
    }

    setAssignmentBusy(true);
    try {
      const response = await fetch(`/api/mapel/${assigningMapel.id}/guru`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guruId: assignmentData.guruId, kelasIds: assignmentData.kelasIds }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Penugasan guru gagal disimpan.");
      setAssigningMapel(null);
      await refresh();
    } catch (cause) {
      setAssignmentError(cause instanceof Error ? cause.message : "Penugasan guru gagal disimpan.");
    } finally {
      setAssignmentBusy(false);
    }
  }

  function toggleAssignmentModal() {
    if (assignmentBusy) return;
    setAssigningMapel(null);
    setAssignmentError("");
  }

  function openAssignmentModal(item: Mapel) {
    setAssignmentLoading(true);
    setAssignmentError("");
    setAssignmentData({ guruId: "", kelasIds: [], guruList: [], kelasList: [] });
    setAssigningMapel(item);
  }

  async function remove(item: Mapel) {
    if (!(await showConfirm(t("Hapus mapel {nama}?").replace("{nama}", item.nama)))) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/mapel/${item.id}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Gagal menghapus mapel.");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Gagal menghapus mapel.");
    } finally {
      setBusy(false);
    }
  }

  const visible = items.filter((item) => item.nama.toLocaleLowerCase(intlLocaleCodes[locale]).includes(search.toLocaleLowerCase(intlLocaleCodes[locale])));

  return (
    <div className="space-y-4">
      <header className="rounded-[var(--radius-card)] border border-border bg-surface p-5 sm:p-6">
        <p className="text-xs font-bold uppercase tracking-[.12em] text-accent-text">{t("Data akademik")}</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground">{t("Mata Pelajaran")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t(readOnly ? "Daftar mata pelajaran yang tersedia di sekolah." : "Mapel yang tersedia untuk guru, materi, tugas, dan asesmen.")}
        </p>
      </header>

      {!readOnly && (
        <>
          <form onSubmit={createMapel} className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-border bg-surface p-4 sm:flex-row sm:items-end">
            <label className="min-w-0 flex-1 text-xs font-semibold text-muted-foreground">
              {t("Tambah mapel")}
              <input value={newMapelName} onChange={(event) => setNewMapelName(event.target.value)} required minLength={2} maxLength={100} placeholder={t("Contoh: Matematika")} className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-border bg-surface px-3 text-sm text-foreground outline-none focus:border-accent" />
            </label>
            <Button type="submit" disabled={busy}>{busy ? t("Menyimpan...") : t("Tambah mapel")}</Button>
          </form>
          <div className="flex flex-col justify-end gap-2 sm:flex-row">
            <a
              href="/api/bulk-import?export=MAPEL"
              className="inline-flex min-h-10 items-center justify-center rounded-lg border border-border bg-surface px-4 text-sm font-semibold text-foreground hover:bg-surface-muted"
            >
              {t("Ekspor Excel")}
            </a>
            <Button type="button" variant="outline" onClick={() => setShowBulkImport(true)}>{t("Input sederet / Impor Excel")}</Button>
          </div>
        </>
      )}

      {error && <p role="alert" className="rounded-[var(--radius-control)] border border-danger bg-danger-subtle p-3 text-sm text-danger">{t(error)}</p>}

      <section className="overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
          <div>
            <h2 className="text-sm font-bold text-foreground">{t("Daftar mapel")}</h2>
            <p className="mt-1 text-xs text-muted-foreground">{loading ? t("Memuat...") : `${items.length} ${t("mapel tersedia")}`}</p>
          </div>
          <input aria-label={t("Cari mapel")} value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("Cari mapel...")} className="min-h-10 w-full rounded-[var(--radius-control)] border border-border bg-surface px-3 text-sm text-foreground outline-none focus:border-accent sm:w-52" />
        </div>
        {loading ? <p className="p-5 text-sm text-muted-foreground">{t("Memuat daftar mapel...")}</p> : visible.length === 0 ? <p className="p-5 text-sm text-muted-foreground">{t("Tidak ada mapel yang cocok.")}</p> : (
          <ul className="divide-y divide-border">
            {visible.map((item) => {
              const used = Object.values(item._count).reduce((sum, count) => sum + count, 0);
              const assignmentsByTeacher = new Map<string, { id: string; nama: string; kelas: string[] }>();
              for (const assignment of item.kelasGuruMapel ?? []) {
                const current = assignmentsByTeacher.get(assignment.guru.id) ?? {
                  id: assignment.guru.id,
                  nama: assignment.guru.nama,
                  kelas: [],
                };
                current.kelas.push(assignment.kelas.kelasReferensi?.label ?? assignment.kelas.judul);
                assignmentsByTeacher.set(assignment.guru.id, current);
              }
              return (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <TranslateContent
                      text={item.nama}
                      className="block"
                      textClassName="block text-sm font-semibold text-foreground"
                    />
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {used > 0 ? t("Sedang digunakan dalam pembelajaran") : t("Belum digunakan")}
                      {" · "}{assignmentsByTeacher.size} {t("guru pengampu")}
                    </p>
                    {assignmentsByTeacher.size > 0 && (
                      <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                        {Array.from(assignmentsByTeacher.values()).map((assignment) => (
                          <li key={assignment.id}>
                            <span className="font-semibold text-foreground">{assignment.nama}:</span>{" "}
                            {assignment.kelas.join(", ")}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  {!readOnly && (
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => openAssignmentModal(item)}>{t("Tambah Guru")}</Button>
                      <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => { setEditingItem(item); setEditMapelName(item.nama); setEditError(""); }}>{t("Edit")}</Button>
                      <Button type="button" size="sm" variant="danger" disabled={busy || used > 0} title={used > 0 ? t("Mapel yang sedang digunakan tidak dapat dihapus") : `${t("Hapus")} ${item.nama}`} onClick={() => void remove(item)}>{t("Hapus")}</Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {!readOnly && <Modal open={editingItem !== null} onClose={closeEditModal} title={t("Edit Mata Pelajaran")} dismissible={!busy}>
        <form onSubmit={updateMapel} className="space-y-4">
          <Input
            label={t("Nama mapel")}
            value={editMapelName}
            onChange={(event) => setEditMapelName(event.target.value)}
            required
            minLength={2}
            maxLength={100}
            autoFocus
          />
          {editError && <p role="alert" className="text-sm text-danger">{t(editError)}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={busy} onClick={closeEditModal}>{t("Batal")}</Button>
            <Button type="submit" disabled={busy}>{busy ? t("Menyimpan...") : t("Simpan perubahan")}</Button>
          </div>
        </form>
      </Modal>}

      {!readOnly && <Modal
        open={assigningMapel !== null}
        onClose={toggleAssignmentModal}
        title={`${t("Tambah Guru")} - ${assigningMapel?.nama ?? ""}`}
        maxWidth="max-w-lg"
        dismissible={!assignmentBusy}
      >
        <form onSubmit={assignTeacher} className="space-y-4">
          <Select
            label={t("Guru")}
            placeholder={assignmentLoading ? t("Memuat...") : t("Pilih guru")}
            value={assignmentData.guruId}
            onChange={(event) => setAssignmentData((current) => ({ ...current, guruId: event.target.value }))}
            disabled={assignmentLoading}
            required
          >
            {assignmentData.guruList.map((guru) => <option key={guru.id} value={guru.id}>{guru.nama}</option>)}
          </Select>
          <div>
            <p className="mb-2 text-xs font-semibold text-foreground">{t("Kelas/Rombel yang diampu")}</p>
            <div className="max-h-56 space-y-1 overflow-y-auto rounded-lg border border-border p-2">
              {assignmentLoading ? <p className="p-2 text-xs text-muted-foreground">{t("Memuat...")}</p> : assignmentData.kelasList.map((kelas) => (
                <label key={kelas.id} className="flex cursor-pointer items-center gap-2 rounded-md p-2 text-sm text-foreground hover:bg-surface-muted">
                  <input type="checkbox" checked={assignmentData.kelasIds.includes(kelas.id)} onChange={() => toggleKelas(kelas.id)} />
                  {kelas.kelasReferensi?.label ?? kelas.judul}
                </label>
              ))}
              {!assignmentLoading && assignmentData.kelasList.length === 0 && <p className="p-2 text-xs text-muted-foreground">{t("Belum ada kelas pembelajaran.")}</p>}
            </div>
          </div>
          {assignmentError && <p role="alert" className="text-sm text-danger">{t(assignmentError)}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={assignmentBusy} onClick={toggleAssignmentModal}>{t("Batal")}</Button>
            <Button type="submit" loading={assignmentBusy} disabled={assignmentLoading}>{t("Simpan penugasan")}</Button>
          </div>
        </form>
      </Modal>}
      {!readOnly && <BulkImportDialog
        open={showBulkImport}
        onClose={() => setShowBulkImport(false)}
        onComplete={() => void refresh()}
        kind="MAPEL"
        title="Mata Pelajaran"
        allowBulkNames
      />}
    </div>
  );
}
