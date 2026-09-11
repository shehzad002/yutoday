import { getCategory } from "@/lib/categories";
import { getRegion } from "@/lib/regions";
import type { FeedArticle } from "@/lib/types";
import { CategoryChips } from "./CategoryChips";
import { FeaturedHero } from "./FeaturedHero";
import { Pagination } from "./Pagination";
import { VideoCard } from "./VideoCard";

export function LiveHome({
  initial,
  region,
  category,
  page = 1,
  totalPages = 1,
  total = 0,
  basePath = "/",
}: {
  initial: FeedArticle[];
  region?: string;
  category?: string;
  page?: number;
  totalPages?: number;
  total?: number;
  basePath?: string;
}) {
  const showFeatured = page <= 1;
  const featured = showFeatured ? initial[0] : undefined;
  const rest = showFeatured ? initial.slice(1) : initial;
  const deskCopy = category
    ? getCategory(category)?.description
    : region
      ? getRegion(region)?.description
      : "";

  return (
    <div className="py-3 sm:py-4">
      <CategoryChips active={category} region={region} />
      {page <= 1 ? (
        <div className="mb-3 sm:mb-4">
          <h1 className="text-xs font-semibold tracking-wide text-yn-muted">
            {category || region ? "Desk briefing" : "Latest news today"}
          </h1>
          {deskCopy ? (
            <p className="mt-2 max-w-3xl text-sm leading-6 text-yn-muted">{deskCopy}</p>
          ) : null}
        </div>
      ) : (
        <p className="mb-3 text-xs font-semibold tracking-wide text-yn-muted sm:mb-4">
          Page {page} of {totalPages} · {total.toLocaleString()} briefings
        </p>
      )}
      {featured ? <FeaturedHero article={featured} /> : null}
      {!featured && !rest.length ? <EmptyNewsroom /> : null}
      {rest.length ? (
        <section className={featured ? "mt-6 sm:mt-10" : ""}>
          <div className="mb-3 flex items-end justify-between gap-3 sm:mb-4">
            <h2 className="text-base font-bold sm:text-lg">
              {page <= 1 ? "More stories" : `Briefings · page ${page}`}
            </h2>
            {page <= 1 && basePath === "/" ? (
              <a href="/latest" className="shrink-0 text-sm font-semibold text-yn-link hover:underline">
                View all latest
              </a>
            ) : null}
          </div>
          <div className="grid gap-x-4 gap-y-6 sm:grid-cols-2 sm:gap-y-8 xl:grid-cols-3 2xl:grid-cols-4">
            {rest.map((article) => (
              <VideoCard key={article.slug} article={article} />
            ))}
          </div>
        </section>
      ) : null}
      <Pagination page={page} totalPages={totalPages} basePath={basePath} />
    </div>
  );
}

function EmptyNewsroom() {
  return (
    <section className="rounded-2xl bg-yn-raised p-5 sm:p-8">
      <h1 className="text-2xl font-bold sm:text-3xl">Stories are on the way</h1>
      <p className="mt-3 max-w-xl text-sm text-yn-muted sm:text-base">
        The desk is gathering the latest briefings from the United States, Canada, the United Kingdom, Europe, the Middle East, Asia, Australia, and Africa.
      </p>
    </section>
  );
}
