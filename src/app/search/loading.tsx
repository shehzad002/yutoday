export default function SearchLoading() {
  return (
    <div className="py-3 sm:py-4" aria-busy="true">
      <div className="h-8 w-40 animate-pulse rounded bg-yn-raised" />
      <p className="mt-6 text-sm font-semibold text-yn-muted">Looking up this story…</p>
      <div className="mt-4 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        <div className="aspect-video animate-pulse rounded-xl bg-yn-raised" />
        <div className="aspect-video animate-pulse rounded-xl bg-yn-raised" />
        <div className="aspect-video animate-pulse rounded-xl bg-yn-raised" />
      </div>
    </div>
  );
}
