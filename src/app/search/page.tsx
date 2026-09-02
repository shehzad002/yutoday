import { VideoCard } from "@/components/VideoCard";
import { ensureArticles, searchArticles } from "@/lib/store";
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
      ? `YuToday stories matching ${query}.`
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
  const articles = query ? searchArticles(query) : [];

  return (
    <div className="py-3 sm:py-4">
      <h1 className="text-2xl font-bold sm:text-3xl">Search</h1>
      <form action="/search" className="mt-4 flex max-w-xl">
        <label className="sr-only" htmlFor="mobile-search">
          Search news
        </label>
        <input
          id="mobile-search"
          name="q"
          defaultValue={query}
          placeholder="Search news"
          autoCapitalize="none"
          autoCorrect="off"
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
      {query ? (
        <p className="mt-4 text-sm text-[#aaa]">
          {articles.length} result{articles.length === 1 ? "" : "s"} for “{query}”
        </p>
      ) : (
        <p className="mt-4 text-sm text-[#aaa]">Type a topic, place, or headline to find briefings.</p>
      )}
      <div className="mt-6 grid gap-x-4 gap-y-6 sm:grid-cols-2 sm:gap-y-8 xl:grid-cols-3">
        {articles.map((article) => (
          <VideoCard key={article.slug} article={article} />
        ))}
      </div>
    </div>
  );
}
