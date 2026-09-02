import { Suspense } from "react";
import { SearchBox } from "@/components/SearchBox";
import { VideoCard } from "@/components/VideoCard";
import { ensureArticles, searchNews, toFeedArticle } from "@/lib/store";
import type { Metadata } from "next";

export const revalidate = 60;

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
  await ensureArticles();
  const query = q?.trim() || "";
  const { matches, related } = query
    ? searchNews(query)
    : { matches: [], related: [] };

  return (
    <div className="py-3 sm:py-4">
      <h1 className="text-2xl font-bold sm:text-3xl">Search</h1>

      {/* One search box on small screens; desktop already has it in the header */}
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

      {query ? (
        <section className="mt-6">
          <h2 className="mb-3 text-base font-bold sm:text-lg">
            Top results
            <span className="ml-2 text-sm font-normal text-yn-muted">
              {matches.length} for “{query}”
            </span>
          </h2>
          {matches.length ? (
            <div className="grid gap-x-4 gap-y-6 sm:grid-cols-2 sm:gap-y-8 xl:grid-cols-3">
              {matches.map((article) => (
                <VideoCard key={article.slug} article={toFeedArticle(article)} />
              ))}
            </div>
          ) : (
            <p className="rounded-xl bg-yn-raised px-4 py-5 text-sm text-yn-muted">
              No close matches for “{query}”. Browse related stories below, or try a broader topic.
            </p>
          )}
        </section>
      ) : null}

      {query && related.length ? (
        <section className="mt-10">
          <h2 className="mb-3 text-base font-bold sm:text-lg">Related</h2>
          <p className="mb-4 text-sm text-yn-muted">More stories connected to this topic</p>
          <div className="grid gap-x-4 gap-y-6 sm:grid-cols-2 sm:gap-y-8 xl:grid-cols-3">
            {related.map((article) => (
              <VideoCard key={article.slug} article={toFeedArticle(article)} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
