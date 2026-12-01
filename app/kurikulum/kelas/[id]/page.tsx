"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import PengumumanCard from "@/components/PengumumanCard";
import TugasCard from "@/components/TugasCard";
import MateriCard from "@/components/MateriCard";
import KelasFeedFilter, { KelasFeedFilterValue } from "@/components/KelasFeedFilter";
import ThemeToggle from "@/components/shared/theme-toggle";
import LanguageSelector from "@/components/LanguageSelector";
import { useLanguage } from "@/lib/i18n";
import ClassMemberPresence from "@/components/kelas/ClassMemberPresence";
import TranslateContent from "@/components/TranslateContent";

const BRAND = "#6B85F6";
type KurikulumTab = "DASHBOARD" | "KELAS" | "AKUN" | "ASESMEN" | "PERFORMA";

function TabIcon({ tab }: { tab: KurikulumTab }) {
  const paths: Record<KurikulumTab, React.ReactNode> = {
    DASHBOARD: <path d="M4 13h6V4H4v9Zm0 7h6v-4H4v4Zm10 0h6v-9h-6v9Zm0-16v4h6V4h-6Z" />,
    KELAS: <path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6" />,
    AKUN: <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m16 0v-2a4 4 0 0 0-3-3.87M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7-7.87a4 4 0 0 1 0 7.75" />,
    ASESMEN: <path d="M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm3 4h4m-4 4h4m-4 4h4" />,
    PERFORMA: <path d="M4 19V5M4 19h17M8 16v-4M13 16V8M18 16V4" />,
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px] flex-shrink-0">{paths[tab]}</svg>;
}

interface SiswaDiKelas {
  siswaId: string;
  siswa: { id: string; nama: string; nis: string | null; fotoProfil: string | null; isActive?: boolean; kelasReferensi: { label: string } | null };
}
interface GuruDiKelas {
  id: string;
  guru: { id: string; nama: string; nik: string | null; fotoProfil: string | null; isActive?: boolean };
  mapel: { id: string; nama: string };
}
interface FeedItem {
  tipe: "PENGUMUMAN" | "ASESMEN" | "TUGAS" | "MATERI";
  timestamp: string;
  data: any;
}
interface KelasDetail {
  id: string;
  judul: string;
  deskripsi: string | null;
  siswa: SiswaDiKelas[];
  guruMapel: GuruDiKelas[];
  feed: FeedItem[];
}

const TABS: { key: KurikulumTab; label: string; href: string }[] = [
  { key: "DASHBOARD", label: "Dashboard", href: "/kurikulum" },
  { key: "KELAS", label: "Kelas", href: "/kurikulum?tab=KELAS" },
  { key: "AKUN", label: "Daftar Akun", href: "/kurikulum?tab=AKUN" },
  { key: "ASESMEN", label: "Asesmen", href: "/kurikulum?tab=ASESMEN" },
  { key: "PERFORMA", label: "Performa Akademik", href: "/kurikulum?tab=PERFORMA" },
];

export default function KurikulumKelasDetailPage() {
  const router = useRouter();
  const params = useParams();
  const kelasId = params.id as string;
  const { t } = useLanguage();

  const [kelas, setKelas] = useState<KelasDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [me, setMe] = useState<{ id: string; nama: string; role: string; fotoProfil: string | null } | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    if (typeof window === "undefined") return "light";
    return window.localStorage.getItem("admin-theme") === "dark" ? "dark" : "light";
  });
  const [section, setSection] = useState<"SISWA" | "GURU" | null>(null);
  const [expandedRombel, setExpandedRombel] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [feedFilter, setFeedFilter] = useState<KelasFeedFilterValue>("SEMUA");
  const filteredFeed = kelas?.feed.filter((item) => feedFilter === "SEMUA" || item.tipe === feedFilter) ?? [];

  useEffect(() => {
    fetch("/api/me").then((r) => r.json()).then((d) => setMe(d.data)).catch(() => {});
  }, []);

  useEffect(() => {
    loadKelas();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kelasId]);

  useEffect(() => {
    document.documentElement.setAttribute("data-admin-theme", theme);
    window.localStorage.setItem("admin-theme", theme);
    return () => document.documentElement.removeAttribute("data-admin-theme");
  }, [theme]);

  async function loadKelas() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/kelas/${kelasId}`);
      const data = await res.json();
      if (!res.ok) {
        setError(t(data.error ?? "Gagal memuat kelas."));
        setLoading(false);
        return;
      }
      setKelas(data.data);
    } catch {
      setError(t("Terjadi kesalahan."));
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth", { method: "DELETE" });
    router.push("/login");
    router.refresh();
  }

  function toggleSidebar() {
    if (window.innerWidth >= 1024) {
      setSidebarCollapsed((value) => !value);
      return;
    }
    setSidebarOpen((v) => !v);
  }

  if (loading) {
    return <div data-admin-theme={theme} className="admin-shell flex min-h-screen items-center justify-center bg-background"><p className="text-sm text-muted-foreground">{t("Memuat...")}</p></div>;
  }
  if (error || !kelas) {
    return (
      <div data-admin-theme={theme} className="admin-shell flex min-h-screen flex-col items-center justify-center gap-3 bg-background">
        <p className="text-sm text-muted-foreground">{t(error || "Kelas tidak ditemukan.")}</p>
        <Button variant="outline" onClick={() => router.push("/kurikulum")}>{t("Kembali")}</Button>
      </div>
    );
  }

  const siswaGrouped = kelas.siswa.reduce((acc: Record<string, SiswaDiKelas[]>, ks) => {
    const label = ks.siswa.kelasReferensi?.label ?? t("Belum Ada Kelas");
    if (!acc[label]) acc[label] = [];
    acc[label].push(ks);
    return acc;
  }, {});
  const guruGrouped = kelas.guruMapel.reduce((acc: Record<string, GuruDiKelas[]>, gm) => {
    const label = gm.mapel.nama;
    if (!acc[label]) acc[label] = [];
    acc[label].push(gm);
    return acc;
  }, {});

  Object.values(siswaGrouped).forEach((group) => group.sort((a, b) => Number(b.siswa.isActive === true) - Number(a.siswa.isActive === true)));
  Object.values(guruGrouped).forEach((group) => group.sort((a, b) => Number(b.guru.isActive === true) - Number(a.guru.isActive === true)));

  return (
    <div data-admin-theme={theme} className="admin-shell flex min-h-screen flex-col bg-background" style={{ fontFamily: "Inter, sans-serif" }}>
      <header className="sticky top-0 z-40 flex h-[68px] items-center justify-between border-b border-border bg-surface px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <button onClick={toggleSidebar} aria-label={t("Toggle sidebar")} className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-surface-muted">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
          </button>
          <div className="relative h-8 w-8 flex-shrink-0"><Image src="/Logo1.png" alt="Classify" fill sizes="32px" className="rounded-[9px] object-contain" /></div>
          <span className="text-[17px] font-bold tracking-[-.04em]">Classify</span>
        </div>
        <div className="flex items-center gap-3">
          <ThemeToggle
            theme={theme}
            onToggle={() => setTheme((value) => (value === "light" ? "dark" : "light"))}
          />
          {me && <div className="hidden text-right sm:block"><p className="text-sm font-semibold text-foreground">{me.nama}</p><p className="text-xs text-muted-foreground">{t(me.role)}</p></div>}
          <div className="hidden h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-surface-muted text-xs font-bold text-muted-foreground sm:flex">
            {me?.fotoProfil ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={me.fotoProfil} alt={me.nama} className="h-full w-full object-cover" />
            ) : (
              me?.nama?.charAt(0) ?? "K"
            )}
          </div>
          <div className="flex items-center gap-2">
            <Link href={`/kurikulum/kelas/${kelasId}/performa`} className="inline-flex min-h-9 items-center rounded-lg border border-border px-3 text-xs font-semibold text-foreground transition-colors hover:bg-surface-muted">
              {t("Lihat performa akademik")} →
            </Link>
            <Button size="sm" variant="outline" onClick={() => router.push("/kurikulum")}>{t("Kembali")}</Button>
          </div>
        </div>
      </header>

      <div className="flex w-full flex-1 px-4 py-5 sm:px-6 lg:px-8">
        {sidebarOpen && <div onClick={() => setSidebarOpen(false)} className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[1px] lg:hidden" />}
        <aside
          aria-label={t("Navigasi kurikulum")}
          className={`fixed inset-y-0 left-0 z-50 w-[min(88vw,22.5rem)] overflow-hidden bg-background p-0 shadow-[8px_0_24px_rgba(15,23,42,0.12)] transition-[transform,width,padding] duration-300 ease-out ${sidebarOpen ? "translate-x-0" : "-translate-x-full"} lg:sticky lg:top-[88px] lg:z-0 lg:h-[calc(100vh-108px)] lg:translate-x-0 lg:self-start lg:shadow-none ${sidebarCollapsed ? "lg:w-0 lg:border-0 lg:p-0" : "lg:w-80"}`}
        >
          <div className="flex min-h-full min-w-0 w-full flex-col rounded-[var(--radius-card)] border border-border bg-surface p-4">
            <p className="mb-3 px-2 pt-2 text-sm font-bold text-foreground">{t("Dashboard Kurikulum")}<br /><span style={{ color: BRAND }}>- {t("Kelas")}</span></p>
            <nav className="flex flex-col gap-1">
              {TABS.map((tab) => (
                <Link
                  key={tab.key}
                  href={tab.href}
                  onClick={() => setSidebarOpen(false)}
                  className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors"
                  style={
                    tab.key === "KELAS"
                      ? theme === "dark"
                        ? { background: "var(--accent-subtle)", color: "var(--accent-text)", boxShadow: "inset 3px 0 0 var(--accent)" }
                        : { background: "var(--accent-subtle)", color: "var(--accent-text)", boxShadow: "inset 3px 0 0 var(--accent)" }
                      : { background: "transparent", color: "var(--muted-foreground)" }
                  }
                >
                  <TabIcon tab={tab.key} />
                  <span>{t(tab.label)}</span>
                </Link>
              ))}
            </nav>
            <LanguageSelector className="mt-auto mb-3" />
            <Button size="md" onClick={handleLogout} className="w-full rounded-xl" style={{ background: "#F8CDBD", color: "#7C4A3A" }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4"><path d="M10 17l5-5-5-5M15 12H3M21 4v16" strokeLinecap="round" strokeLinejoin="round" /></svg>
              {t("Keluar")}
            </Button>
          </div>
        </aside>

        <main className="min-w-0 flex-1 lg:pl-6">
          <div className="mx-auto w-full max-w-5xl">
            <section className="rounded-[var(--radius-card)] border border-border border-l-4 border-l-accent bg-surface p-4 sm:p-6">
              <p className="text-xs font-bold uppercase tracking-wide text-accent-text">{t("Detail Kelas")}</p>
              <h1 className="mt-1 break-words text-xl font-bold text-foreground sm:text-2xl">
                <TranslateContent text={kelas.judul} textClassName="block" />
              </h1>
              {kelas.deskripsi && (
                <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">
                  <TranslateContent text={kelas.deskripsi} textClassName="block" />
                </p>
              )}
            </section>

            <div className="mt-4 grid grid-cols-2 gap-2 sm:gap-3">
              {(["SISWA", "GURU"] as const).map((type) => {
                const isStudent = type === "SISWA";
                const isActive = section === type;
                const count = isStudent ? kelas.siswa.length : new Set(kelas.guruMapel.map((assignment) => assignment.guru.id)).size;
                return (
                  <button key={type} type="button" aria-expanded={isActive} onClick={() => setSection(isActive ? null : type)} className={`flex min-h-[72px] min-w-0 cursor-pointer items-center justify-between gap-2 rounded-[var(--radius-card)] border px-3 py-3 text-left transition-colors sm:px-4 ${isActive ? "border-accent bg-accent-subtle" : "border-border bg-surface hover:border-accent hover:bg-accent-subtle"}`}>
                    <span className="min-w-0"><span className="block truncate text-sm font-bold text-foreground">{t(isStudent ? "Siswa" : "Guru")}</span><span className="mt-0.5 block text-xs text-muted-foreground">{t("Lihat daftar")}</span></span>
                    <span className={`flex h-9 min-w-9 flex-shrink-0 items-center justify-center rounded-[var(--radius-control)] px-2 text-sm font-bold ${isActive ? "bg-accent text-accent-foreground" : "bg-surface-muted text-foreground"}`}>{count}</span>
                  </button>
                );
              })}
            </div>

            {section === "SISWA" && (
              <div className="mt-3 space-y-3 rounded-[var(--radius-card)] border border-border bg-surface p-3 sm:p-4">
                {Object.keys(siswaGrouped).length === 0 ? <p className="text-sm text-muted-foreground">{t("Belum ada siswa di kelas ini.")}</p> : Object.entries(siswaGrouped).sort(([, a], [, b]) => b.filter((item) => item.siswa.isActive === true).length - a.filter((item) => item.siswa.isActive === true).length).map(([label, list]) => {
                  const isOpen = expandedRombel === label;
                  return (
                    <div key={label} className="border border-border bg-surface">
                      <button onClick={() => setExpandedRombel(isOpen ? null : label)} className="flex w-full cursor-pointer items-center justify-between px-5 py-3.5 text-left">
                        <div className="flex items-center gap-2"><p className="text-sm font-bold text-foreground">{label}</p><Badge tone="brand">{list.length} {t("Siswa")}</Badge></div>
                        <svg viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" strokeWidth="2" className={`h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`}><path d="m6 9 6 6 6-6" /></svg>
                      </button>
                      {isOpen && (
                        <div className="space-y-2 border-t border-border p-4">
                          {list.map((ks) => (
                            <button key={ks.siswaId} onClick={() => router.push(`/profil/${ks.siswa.id}`)} className="flex w-full cursor-pointer items-center gap-3 rounded-[var(--radius-card)] border border-border p-3 text-left transition-colors hover:border-accent hover:bg-accent-subtle">
                              <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-muted text-xs font-bold text-muted-foreground">
                                {ks.siswa.fotoProfil ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img src={ks.siswa.fotoProfil} alt={ks.siswa.nama} className="h-full w-full object-cover" />
                                ) : (
                                  ks.siswa.nama.charAt(0)
                                )}
                              </div>
                              <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-foreground">{ks.siswa.nama}</p><ClassMemberPresence isActive={ks.siswa.isActive ?? false} t={t} /></div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {section === "GURU" && (
              <div className="mt-3 rounded-[var(--radius-card)] border border-border bg-surface p-3 sm:p-4">
                {Object.keys(guruGrouped).length === 0 ? <p className="text-sm text-muted-foreground">{t("Belum ada guru mengajar di kelas ini.")}</p> : Object.entries(guruGrouped).sort(([, a], [, b]) => b.filter((item) => item.guru.isActive === true).length - a.filter((item) => item.guru.isActive === true).length).map(([mapel, list]) => (
                  <div key={mapel} className="mb-4">
                    <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">{mapel}</p>
                    <div className="space-y-2">
                      {list.map((gm) => (
                        <button key={gm.id} onClick={() => router.push(`/profil/${gm.guru.id}`)} className="flex w-full cursor-pointer items-center gap-3 rounded-[var(--radius-card)] border border-border bg-surface p-3 text-left transition-colors hover:border-accent hover:bg-accent-subtle">
                          <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-muted text-xs font-bold text-muted-foreground">
                            {gm.guru.fotoProfil ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={gm.guru.fotoProfil} alt={gm.guru.nama} className="h-full w-full object-cover" />
                            ) : (
                              gm.guru.nama.charAt(0)
                            )}
                          </div>
                          <p className="text-sm font-semibold text-foreground">{gm.guru.nama}</p><ClassMemberPresence isActive={gm.guru.isActive ?? false} t={t} />
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {section === null && (
              <section className="mt-7 border-t border-border pt-5">
                <div className="mb-3"><h2 className="text-base font-bold text-foreground">{t("Aktivitas Kelas")}</h2><p className="mt-1 text-xs text-muted-foreground">{t("Pengumuman, materi, tugas, dan asesmen di kelas ini.")}</p></div>
                <KelasFeedFilter value={feedFilter} onChange={setFeedFilter} />
                <div className="mt-3 space-y-3">
                  {filteredFeed.length === 0 ? <p className="text-sm text-muted-foreground">{t(kelas.feed.length === 0 ? "Belum ada aktivitas di kelas ini." : "Tidak ada konten untuk filter ini.")}</p> : filteredFeed.map((item, i) => {
                    if (item.tipe === "PENGUMUMAN") return <PengumumanCard key={`p-${i}`} data={item.data} currentUserId={me?.id ?? ""} />;
                    if (item.tipe === "TUGAS") return <TugasCard key={`t-${i}`} data={item.data} currentUserId={me?.id ?? ""} role="KURIKULUM" />;
                    if (item.tipe === "MATERI") return <MateriCard key={`m-${i}`} data={item.data} />;
                    const a = item.data;
                    return (
                      <button
                        key={`a-${i}`}
                        onClick={() => router.push(`/kurikulum/asesmen/${a.id}`)}
                        className="block w-full cursor-pointer rounded-[var(--radius-card)] border border-border bg-surface p-4 text-left transition-colors hover:border-accent hover:bg-accent-subtle"
                      >
                        <div className="flex items-center gap-2">
                          <Badge tone="brand">{t(a.tipe === "KUIS" ? "Kuis" : "Ujian Online")}</Badge>
                          {a.mapel && <Badge tone="gray"><TranslateContent text={a.mapel.nama} textClassName="inline" /></Badge>}
                        </div>
                        <TranslateContent text={a.judul} className="mt-2 block" textClassName="text-sm font-bold text-foreground" />
                        <p className="mt-1 text-xs text-muted-foreground">{a._count?.soal ?? 0} {t("soal")} · {t("oleh")} {a.guru?.nama} — {t("Lihat ujian & jawaban siswa")}</p>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        </main>
      </div>

      <footer className="border-t border-border bg-surface px-4 py-5 text-center text-xs text-muted-foreground sm:px-6">© 2026 Classify. {t("Sistem pembelajaran yang lebih terarah.")}</footer>

      <style jsx global>{`
        [data-admin-theme="dark"] { color-scheme: dark; }
        .admin-shell[data-admin-theme="dark"] { background: var(--background) !important; color: var(--foreground); }

        [data-admin-theme="dark"] header,
        [data-admin-theme="dark"] .bg-white { background-color: var(--surface) !important; }
        [data-admin-theme="dark"] [class~="bg-[#f6f7fb]"],
        [data-admin-theme="dark"] [class~="bg-[#F9FAFB]"] { background-color: var(--background) !important; }
        [data-admin-theme="dark"] [class~="bg-[#E5E7EB]"] { background-color: var(--border) !important; }

        [data-admin-theme="dark"] header,
        [data-admin-theme="dark"] [class~="border-[#e1e5ed]"],
        [data-admin-theme="dark"] [class~="border-[#dfe4ef]"],
        [data-admin-theme="dark"] [class~="border-[#e6e9f0]"],
        [data-admin-theme="dark"] [class~="border-[#edf0f5]"] { border-color: var(--border) !important; }

        [data-admin-theme="dark"] :is([class*="text-[#111827]" i], [class*="text-[#182033]" i]) { color: #f3f6fb !important; }
        [data-admin-theme="dark"] :is(
          [class*="text-[#64748B]" i], [class*="text-[#6B7280]" i], [class*="text-[#94A3B8]" i],
          [class*="text-[#9CA3AF]" i], [class*="text-[#748096]" i], [class*="text-[#435064]" i],
          [class*="text-[#4f5b70]" i], [class*="text-[#576277]" i], [class*="text-[#8290a3]" i]
        ) { color: var(--muted-foreground) !important; }

        [data-admin-theme="dark"] [class*="hover:bg-"]:hover { background-color: rgba(107, 133, 246, .14) !important; }
        [data-admin-theme="dark"] [class~="hover:border-[#bdc8f8]"]:hover { border-color: #6B85F6 !important; }

        [data-admin-theme="dark"] footer { background: var(--surface) !important; border-color: var(--border) !important; }
      `}</style>
    </div>
  );
}
