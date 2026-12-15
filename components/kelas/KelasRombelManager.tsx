"use client";

import { useCallback, useEffect, useState } from "react";
import Button from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Input";
import { showConfirm } from "@/lib/dialog";
import { useLanguage } from "@/lib/i18n";
import { TranslatedOption } from "@/components/TranslateContent";
import BulkImportDialog from "@/components/BulkImportDialog";

interface Jurusan {
  id: string;
  nama: string;
  _count: { kelasReferensi: number };
}

interface KelasReferensi {
  id: string;
  label: string;
  jenjang: string;
  tingkat: number | null;
  rombel: string | null;
  jurusanId: string | null;
  jurusan: { id: string; nama: string } | null;
  kelas: { id: string } | null;
  _count: { siswa: number };
}

const JENJANG = ["SMK", "SMA", "SMP"];

async function fetchMasterData() {
  const [jurusanResponse, kelasResponse] = await Promise.all([
    fetch("/api/jurusan", { cache: "no-store" }),
    fetch("/api/kelas-referensi", { cache: "no-store" }),
  ]);
  const [jurusanData, kelasData] = await Promise.all([jurusanResponse.json(), kelasResponse.json()]);
  if (!jurusanResponse.ok) throw new Error(jurusanData.error ?? "Gagal memuat jurusan.");
  if (!kelasResponse.ok) throw new Error(kelasData.error ?? "Gagal memuat kelas rombel.");
  if (!Array.isArray(jurusanData.data)) throw new Error("Daftar jurusan tidak valid.");
  if (!Array.isArray(kelasData.data)) throw new Error("Daftar kelas rombel tidak valid.");
  return { jurusanList: jurusanData.data, kelasList: kelasData.data };
}

export default function KelasRombelManager() {
  const { t } = useLanguage();
  const [jurusanList, setJurusanList] = useState<Jurusan[]>([]);
  const [kelasList, setKelasList] = useState<KelasReferensi[]>([]);
  const [newJurusan, setNewJurusan] = useState("");
  const [editingJurusan, setEditingJurusan] = useState<Jurusan | null>(null);
  const [editingJurusanName, setEditingJurusanName] = useState("");
  const [editingRombel, setEditingRombel] = useState<KelasReferensi | null>(null);
  const [jenjang, setJenjang] = useState("SMK");
  const [tingkat, setTingkat] = useState("10");
  const [jurusanId, setJurusanId] = useState("");
  const [rombel, setRombel] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showJurusanImport, setShowJurusanImport] = useState(false);
  const [showRombelImport, setShowRombelImport] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchMasterData();
      setJurusanList(data.jurusanList);
      setKelasList(data.kelasList);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Gagal memuat data kelas rombel.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchMasterData()
      .then((data) => {
        if (active) {
          setJurusanList(data.jurusanList);
          setKelasList(data.kelasList);
        }
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Gagal memuat data kelas rombel.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  function resetRombelForm() {
    setEditingRombel(null);
    setJenjang("SMK");
    setTingkat("10");
    setJurusanId("");
    setRombel("");
  }

  function startEditingRombel(item: KelasReferensi) {
    setEditingRombel(item);
    setJenjang(item.jenjang);
    setTingkat(item.tingkat?.toString() ?? "");
    setJurusanId(item.jurusanId ?? "");
    setRombel(item.rombel ?? "");
  }

  async function saveJurusan(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(editingJurusan ? `/api/jurusan/${editingJurusan.id}` : "/api/jurusan", {
        method: editingJurusan ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nama: editingJurusan ? editingJurusanName : newJurusan }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Jurusan gagal disimpan.");
      setNewJurusan("");
      setEditingJurusan(null);
      setEditingJurusanName("");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Jurusan gagal disimpan.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteJurusan(item: Jurusan) {
    if (!(await showConfirm(t('Hapus jurusan "{nama}"?').replace("{nama}", item.nama)))) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/jurusan/${item.id}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Jurusan gagal dihapus.");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Jurusan gagal dihapus.");
    } finally {
      setBusy(false);
    }
  }

  async function saveRombel(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(editingRombel ? `/api/kelas-referensi/${editingRombel.id}` : "/api/kelas-referensi", {
        method: editingRombel ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jenjang, tingkat: Number(tingkat), jurusanId: jurusanId || null, rombel }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Kelas rombel gagal disimpan.");
      resetRombelForm();
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Kelas rombel gagal disimpan.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteRombel(item: KelasReferensi) {
    if (!(await showConfirm(t('Hapus kelas rombel "{label}"?').replace("{label}", item.label)))) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/kelas-referensi/${item.id}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Kelas rombel gagal dihapus.");
      if (editingRombel?.id === item.id) resetRombelForm();
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Kelas rombel gagal dihapus.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <header className="rounded-[var(--radius-card)] border border-border bg-surface p-5 sm:p-6">
        <p className="text-xs font-bold uppercase tracking-[.12em] text-accent-text">{t("Data akademik")}</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground">{t("Jurusan, Kelas, dan Rombel")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("Daftarkan jurusan dan kelas rombel. Kelas pembelajaran dapat dibuat otomatis dari daftar ini.")}</p>
      </header>

      {error && <p role="alert" className="rounded-lg border border-danger bg-danger-subtle p-3 text-sm text-danger">{t(error)}</p>}

      <section className="space-y-4 rounded-[var(--radius-card)] border border-border bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-foreground">{t("Jurusan")}</h2>
            <p className="mt-1 text-xs text-muted-foreground">{t("Contoh: PPLG, DKV, atau Perhotelan.")}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href="/api/bulk-import?export=JURUSAN" className="inline-flex min-h-10 items-center justify-center rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-foreground hover:bg-surface-muted">{t("Ekspor Excel")}</a>
            <Button type="button" size="sm" variant="outline" onClick={() => setShowJurusanImport(true)}>{t("Input sederet / Impor Excel")}</Button>
          </div>
        </div>
        <form onSubmit={saveJurusan} className="flex flex-col gap-2 sm:flex-row">
          <Input
            label={editingJurusan ? t("Nama jurusan") : t("Tambah jurusan")}
            value={editingJurusan ? editingJurusanName : newJurusan}
            onChange={(event) => editingJurusan ? setEditingJurusanName(event.target.value) : setNewJurusan(event.target.value)}
            required
            minLength={2}
            maxLength={100}
          />
          <div className="flex gap-2 sm:self-end">
            <Button type="submit" disabled={busy}>{t(editingJurusan ? "Simpan" : "Tambah jurusan")}</Button>
            {editingJurusan && <Button type="button" variant="outline" disabled={busy} onClick={() => { setEditingJurusan(null); setEditingJurusanName(""); }}>{t("Batal")}</Button>}
          </div>
        </form>
        {loading ? <p className="text-sm text-muted-foreground">{t("Memuat...")}</p> : (
          <ul className="divide-y divide-border rounded-lg border border-border">
            {jurusanList.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
                <div>
                  <p className="text-sm font-semibold text-foreground">{item.nama}</p>
                  <p className="text-xs text-muted-foreground">{item._count.kelasReferensi} {t("kelas rombel")}</p>
                </div>
                <div className="flex gap-2">
                  <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => { setEditingJurusan(item); setEditingJurusanName(item.nama); }}>{t("Edit")}</Button>
                  <Button type="button" size="sm" variant="danger" disabled={busy || item._count.kelasReferensi > 0} onClick={() => void deleteJurusan(item)}>{t("Hapus")}</Button>
                </div>
              </li>
            ))}
            {jurusanList.length === 0 && <li className="p-3 text-sm text-muted-foreground">{t("Belum ada jurusan.")}</li>}
          </ul>
        )}
      </section>

      <section className="space-y-4 rounded-[var(--radius-card)] border border-border bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-foreground">{t("Kelas dan rombel")}</h2>
            <p className="mt-1 text-xs text-muted-foreground">{t("Nama dibuat otomatis, misalnya 12 PPLG 2.")}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href="/api/bulk-import?export=ROMBEL" className="inline-flex min-h-10 items-center justify-center rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-foreground hover:bg-surface-muted">{t("Ekspor Excel")}</a>
            <Button type="button" size="sm" variant="outline" onClick={() => setShowRombelImport(true)}>{t("Impor Rombel dari Excel")}</Button>
          </div>
        </div>
        <form onSubmit={saveRombel} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Select label={t("Jenjang")} value={jenjang} onChange={(event) => setJenjang(event.target.value)}>
            {JENJANG.map((value) => <option key={value} value={value}>{value}</option>)}
          </Select>
          <Input label={t("Tingkat kelas")} type="number" min={1} max={12} value={tingkat} onChange={(event) => setTingkat(event.target.value)} required />
          <Select label={t("Jurusan")} value={jurusanId} onChange={(event) => setJurusanId(event.target.value)}>
            <option value="">{t("Tanpa jurusan")}</option>
            {jurusanList.map((item) => <TranslatedOption key={item.id} value={item.id} text={item.nama} />)}
          </Select>
          <Input label={t("Rombel")} value={rombel} onChange={(event) => setRombel(event.target.value)} placeholder="1" required maxLength={40} />
          <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
            <Button type="submit" disabled={busy}>{t(editingRombel ? "Simpan perubahan" : "Tambah kelas rombel")}</Button>
            {editingRombel && <Button type="button" variant="outline" disabled={busy} onClick={resetRombelForm}>{t("Batal")}</Button>}
          </div>
        </form>
        <div className="overflow-hidden rounded-lg border border-border">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 border-b border-border bg-surface-muted px-3 py-2 text-xs font-semibold text-muted-foreground sm:grid-cols-[minmax(0,1fr)_minmax(8rem,auto)_auto]">
            <span>{t("Kelas rombel")}</span><span className="hidden sm:inline">{t("Status kelas")}</span><span>{t("Aksi")}</span>
          </div>
          {loading ? <p className="p-3 text-sm text-muted-foreground">{t("Memuat...")}</p> : kelasList.length === 0 ? (
            <p className="p-3 text-sm text-muted-foreground">{t("Belum ada kelas rombel terdaftar.")}</p>
          ) : kelasList.map((item) => (
            <div key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border px-3 py-3 last:border-0 sm:grid-cols-[minmax(0,1fr)_minmax(8rem,auto)_auto]">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">{item.label}</p>
                <p className="text-xs text-muted-foreground">{item._count.siswa} {t("siswa")}</p>
              </div>
              <span className="hidden text-xs text-muted-foreground sm:inline">{item.kelas ? t("Kelas sudah dibuat") : t("Belum dibuat")}</span>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => startEditingRombel(item)}>{t("Edit")}</Button>
                <Button type="button" size="sm" variant="danger" disabled={busy || item._count.siswa > 0 || Boolean(item.kelas)} onClick={() => void deleteRombel(item)}>{t("Hapus")}</Button>
              </div>
            </div>
          ))}
        </div>
      </section>
      <BulkImportDialog
        open={showJurusanImport}
        onClose={() => setShowJurusanImport(false)}
        onComplete={() => void refresh()}
        kind="JURUSAN"
        title="Jurusan"
        allowBulkNames
      />
      <BulkImportDialog
        open={showRombelImport}
        onClose={() => setShowRombelImport(false)}
        onComplete={() => void refresh()}
        kind="ROMBEL"
        title="Kelas dan Rombel"
      />
    </div>
  );
}
