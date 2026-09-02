"use client";

import { useEffect, useState } from "react";
import { CategoryChips } from "./CategoryChips";
import { FeaturedHero } from "./FeaturedHero";
import { VideoCard } from "./VideoCard";
import type { FeedArticle } from "@/lib/types";

export function LiveHome({
  initial,
  region,
  category,
}: {
  initial: FeedArticle[];
  region?: string;
  category?: string;
}) {
  const [articles, setArticles] = useState(initial);
  const [updatedAt, setUpdatedAt] = useState(Date.now());
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const params = new URLSearchParams();
    if (region) params.set("region", region);
    if (category) params.set("category", category);
    const query = params.toString();

    const pull = async () => {
      try {
        const response = await fetch(`/api/latest${query ? `?${query}` : ""}`, {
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
  }, [region, category]);

  const [featured, ...rest] = articles;
  const seconds = Math.max(0, Math.round((now - updatedAt) / 1000));

  return (
    <div className="py-4">
      <CategoryChips active={category} region={region} />
      <p className="mb-4 text-xs font-semibold tracking-wide text-[#aaa]">
        <span className="mr-2 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-[#ff0000]" />
        LIVE · updates on this page · {seconds < 5 ? "just now" : `${seconds}s ago`}
      </p>
      {featured ? <FeaturedHero article={featured} /> : <EmptyNewsroom />}
      {rest.length ? (
        <section className="mt-10">
          <h2 className="mb-4 text-lg font-bold">Latest briefings</h2>
          <div className="grid gap-x-4 gap-y-8 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {rest.map((article) => (
              <VideoCard key={article.slug} article={article} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

function EmptyNewsroom() {
  return (
    <section className="rounded-2xl bg-[#212121] p-8">
      <h1 className="text-3xl font-bold">Stories are on the way</h1>
      <p className="mt-3 max-w-2xl text-[#cfcfcf]">
        The desk is gathering the latest briefings from the United States, Canada, Europe, Asia, Australia, and Africa.
      </p>
    </section>
  );
}
