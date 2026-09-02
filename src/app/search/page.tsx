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
      <form action="/search" className="mt-4 flex max-w-xl" autoComplete="off">
        <label className="sr-only" htmlFor="mobile-search">
          Search news
        </label>
        <input
          id="mobile-search"
          name="q"
          defaultValue={query}
          placeholder="Search news"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          className="h-12 min-w-0 flex-1 rounded-l-full border border-[#303030] bg-[#121212] px-4 text-base outline-none focus:border-[#3ea6ff]"
        />
        <button
          type="submit"
          className="h-12 shrink-0 rounded-r-full bg-[#222] px-5 text-sm font-semibold hover:bg-[#2a2a2a]"
        >
          Search
        </button>
      </form>

      {!query ? (
        <p className="mt-4 text-sm text-[#aaa]">
          Type a topic, place, or headline — we’ll show top matches, then related stories.
        </p>
      ) : null}

      {query ? (
        <section className="mt-6">
          <h2 className="mb-3 text-base font-bold sm:text-lg">
            Top results
            <span className="ml-2 text-sm font-normal text-[#aaa]">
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
            <p className="rounded-xl bg-[#212121] px-4 py-5 text-sm text-[#cfcfcf]">
              No close matches for “{query}”. Browse related stories below, or try a broader topic.
            </p>
          )}
        </section>
      ) : null}

      {query && related.length ? (
        <section className="mt-10">
          <h2 className="mb-3 text-base font-bold sm:text-lg">Related</h2>
          <p className="mb-4 text-sm text-[#aaa]">More stories connected to this topic</p>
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
