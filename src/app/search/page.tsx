import { Suspense } from "react";
import { SearchBox } from "@/components/SearchBox";
import { VideoCard } from "@/components/VideoCard";
import { fulfillSearchQuery } from "@/lib/search-desk";
import { toFeedArticle } from "@/lib/store";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}): Promise<Metadata> {
  const { q } = await searchParams;
  const query = q?.trim() || "";
  return {
    title: query ? `Search results for ${query}` : "Search news",
    description: query
      ? `YuToday stories matching ${query}, plus related briefings.`
      : "Search YuToday briefings.",
    robots: { index: false, follow: true },
  };
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const query = q?.trim() || "";
  const result = query
    ? await fulfillSearchQuery(query)
    : { matches: [], related: [], published: 0, lookedUp: false };

  return (
    <div className="py-3 sm:py-4">
      <h1 className="text-2xl font-bold sm:text-3xl">Search</h1>

      <div className="mt-4 max-w-xl md:hidden">
        <Suspense fallback={<div className="h-12 rounded-full bg-yn-input" />}>
          <SearchBox size="page" autoFocus={!query} />
        </Suspense>
      </div>

      {!query ? (
        <p className="mt-4 text-sm text-yn-muted">
          Start typing for topic and story suggestions, then press Search.
        </p>
      ) : (
        <p className="mt-4 hidden text-sm text-yn-muted md:block">
          Results for “{query}”
        </p>
      )}

      {query && result.published > 0 ? (
        <p className="mt-3 rounded-xl bg-yn-raised px-4 py-3 text-sm text-yn-muted">
          We found {result.published === 1 ? "a briefing" : `${result.published} briefings`} for
          this search and saved {result.published === 1 ? "it" : "them"} on the site. Archive
          lookups stay off the homepage so they are not mixed with live news.
        </p>
      ) : null}

      {query ? (
        <section className="mt-6">
          <h2 className="mb-3 text-base font-bold sm:text-lg">
            Top results
            <span className="ml-2 text-sm font-normal text-yn-muted">
              {result.matches.length} for “{query}”
            </span>
          </h2>
          {result.matches.length ? (
            <div className="grid gap-x-4 gap-y-6 sm:grid-cols-2 sm:gap-y-8 xl:grid-cols-3">
              {result.matches.map((article) => (
                <VideoCard key={article.slug} article={toFeedArticle(article)} />
              ))}
            </div>
          ) : (
            <p className="rounded-xl bg-yn-raised px-4 py-5 text-sm text-yn-muted">
              {result.lookedUp
                ? `We looked this up and could not find a publishable report for “${query}”. Try a person’s name, place, or a more specific headline.`
                : `No close matches for “${query}”. Browse related stories below, or try a broader topic.`}
            </p>
          )}
        </section>
      ) : null}

      {query && result.related.length ? (
        <section className="mt-10">
          <h2 className="mb-3 text-base font-bold sm:text-lg">Related</h2>
          <p className="mb-4 text-sm text-yn-muted">More stories connected to this topic</p>
          <div className="grid gap-x-4 gap-y-6 sm:grid-cols-2 sm:gap-y-8 xl:grid-cols-3">
            {result.related.map((article) => (
              <VideoCard key={article.slug} article={toFeedArticle(article)} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
