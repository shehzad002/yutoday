export default function Loading() {
  return (
    <div className="py-3 sm:py-4" aria-busy="true" aria-live="polite">
      <div className="mb-4 h-8 w-full max-w-xl animate-pulse rounded-full bg-yn-raised" />
      <div className="mb-3 h-3 w-40 animate-pulse rounded bg-yn-raised" />
      <div className="aspect-[21/9] w-full animate-pulse rounded-2xl bg-yn-raised" />
      <div className="mt-8 grid gap-x-4 gap-y-6 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={index} className="space-y-3">
            <div className="aspect-video animate-pulse rounded-xl bg-yn-raised" />
            <div className="h-4 w-11/12 animate-pulse rounded bg-yn-raised" />
            <div className="h-4 w-2/3 animate-pulse rounded bg-yn-raised" />
          </div>
        ))}
      </div>
      <p className="mt-6 text-sm font-semibold text-yn-muted">Loading briefings…</p>
    </div>
  );
}
