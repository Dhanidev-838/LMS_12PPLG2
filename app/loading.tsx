import Image from "next/image";

export default function Loading() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 text-foreground">
      <section
        role="status"
        aria-live="polite"
        aria-label="Memuat halaman"
        className="w-full max-w-sm rounded-[var(--radius-card)] border border-border bg-surface p-5 shadow-[0_16px_40px_rgba(15,23,42,.10)]"
      >
        <div className="flex items-center gap-3 border-b border-border pb-4">
          <div className="relative h-9 w-9 flex-shrink-0">
            <Image src="/Logo1.png" alt="Classify" fill sizes="36px" className="rounded-[9px] object-contain" />
          </div>
          <div>
            <p className="text-sm font-bold text-foreground">Classify</p>
            <p className="text-xs text-muted-foreground">Memuat halaman...</p>
          </div>
        </div>

        <div className="mt-4 space-y-3" aria-hidden="true">
          <div className="h-3 w-28 animate-pulse rounded-full bg-surface-muted" />
          <div className="h-16 animate-pulse rounded-xl border border-border bg-surface-muted" />
          <div className="grid grid-cols-3 gap-2">
            <div className="h-12 animate-pulse rounded-lg border border-border bg-surface-muted" />
            <div className="h-12 animate-pulse rounded-lg border border-border bg-surface-muted [animation-delay:150ms]" />
            <div className="h-12 animate-pulse rounded-lg border border-border bg-surface-muted [animation-delay:300ms]" />
          </div>
        </div>
      </section>
    </main>
  );
}
