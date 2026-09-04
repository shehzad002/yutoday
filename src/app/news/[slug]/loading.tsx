export default function NewsLoading() {
  return (
    <div className="grid gap-8 pt-2 lg:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]" aria-busy="true" aria-live="polite">
      <div className="min-w-0">
        <div className="mb-3 h-3 w-48 animate-pulse rounded bg-yn-raised" />
        <div className="aspect-video w-full animate-pulse rounded-xl bg-yn-raised sm:rounded-2xl" />
        <div className="mt-4 h-8 w-11/12 animate-pulse rounded bg-yn-raised" />
        <div className="mt-2 h-8 w-2/3 animate-pulse rounded bg-yn-raised" />
        <div className="mt-5 flex items-center gap-3">
          <div className="h-10 w-10 animate-pulse rounded-full bg-yn-raised" />
          <div className="h-4 w-40 animate-pulse rounded bg-yn-raised" />
        </div>
        <div className="mt-5 space-y-3 rounded-2xl bg-yn-raised p-5">
          <div className="h-4 w-full animate-pulse rounded bg-yn-hover" />
          <div className="h-4 w-full animate-pulse rounded bg-yn-hover" />
          <div className="h-4 w-4/5 animate-pulse rounded bg-yn-hover" />
        </div>
        <p className="mt-6 text-sm font-semibold text-yn-muted">Loading briefing…</p>
      </div>
      <div className="hidden space-y-4 lg:block">
        <div className="h-4 w-24 animate-pulse rounded bg-yn-raised" />
        <div className="aspect-video animate-pulse rounded-xl bg-yn-raised" />
        <div className="aspect-video animate-pulse rounded-xl bg-yn-raised" />
      </div>
    </div>
  );
}
