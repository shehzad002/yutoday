"use client";

import { useEffect, useState } from "react";
import { CategoryChips } from "./CategoryChips";
import { FeaturedHero } from "./FeaturedHero";
import { Pagination } from "./Pagination";
import { VideoCard } from "./VideoCard";
import type { FeedArticle } from "@/lib/types";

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
  const [articles, setArticles] = useState(initial);
  const [updatedAt, setUpdatedAt] = useState(Date.now());
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    setArticles(initial);
    setUpdatedAt(Date.now());
  }, [initial]);

  useEffect(() => {
    // Live refresh only on page 1 so older pages stay stable while browsing.
    if (page > 1) return;

    const params = new URLSearchParams();
    if (region) params.set("region", region);
    if (category) params.set("category", category);
    params.set("page", "1");
    const query = params.toString();

    const pull = async () => {
      try {
        const response = await fetch(`/api/latest?${query}`, {
          cache: "no-store",
        });
        const data = (await response.json()) as { articles?: FeedArticle[] };
        if (data.articles?.length) {
          setArticles(data.articles);
          setUpdatedAt(Date.now());
        }
      } catch {
        return;
      }
    };

    const timer = window.setInterval(pull, 60_000);
    const clock = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => {
      window.clearInterval(timer);
      window.clearInterval(clock);
    };
  }, [region, category, page]);

  const showFeatured = page <= 1;
  const featured = showFeatured ? articles[0] : undefined;
  const rest = showFeatured ? articles.slice(1) : articles;
  const seconds = Math.max(0, Math.round((now - updatedAt) / 1000));

  return (
    <div className="py-3 sm:py-4">
      <CategoryChips active={category} region={region} />
      {page <= 1 ? (
        <p className="mb-3 text-xs font-semibold tracking-wide text-[#aaa] sm:mb-4">
          <span className="mr-1.5 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-[#ff0000]" />
          <span className="sm:hidden">LIVE · {seconds < 5 ? "now" : `${seconds}s`}</span>
          <span className="hidden sm:inline">
            LIVE · updates on this page · {seconds < 5 ? "just now" : `${seconds}s ago`}
          </span>
        </p>
      ) : (
        <p className="mb-3 text-xs font-semibold tracking-wide text-[#aaa] sm:mb-4">
          Page {page} of {totalPages} · {total.toLocaleString()} briefings
        </p>
      )}
      {featured ? <FeaturedHero article={featured} /> : null}
      {!featured && !rest.length ? <EmptyNewsroom /> : null}
      {rest.length ? (
        <section className={featured ? "mt-6 sm:mt-10" : ""}>
          <div className="mb-3 flex items-end justify-between gap-3 sm:mb-4">
            <h2 className="text-base font-bold sm:text-lg">
              {page <= 1 ? "Latest briefings" : `Briefings · page ${page}`}
            </h2>
            {page <= 1 && basePath === "/" ? (
              <a href="/latest" className="shrink-0 text-sm font-semibold text-[#3ea6ff] hover:underline">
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
    <section className="rounded-2xl bg-[#212121] p-5 sm:p-8">
      <h1 className="text-2xl font-bold sm:text-3xl">Stories are on the way</h1>
      <p className="mt-3 max-w-2xl text-sm text-[#cfcfcf] sm:text-base">
        The desk is gathering the latest briefings from the United States, Canada, Europe, Asia, Australia, and Africa.
      </p>
    </section>
  );
}
