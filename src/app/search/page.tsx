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
    <div className="py-4">
      <h1 className="text-3xl font-bold">Search</h1>
      <form action="/search" className="mt-4 flex max-w-xl">
        <input
          name="q"
          defaultValue={query}
          placeholder="Search news"
          className="h-11 w-full rounded-l-full border border-[#303030] bg-[#121212] px-4"
        />
        <button type="submit" className="rounded-r-full bg-[#222] px-5">
          Search
        </button>
      </form>
      {query ? (
        <p className="mt-4 text-sm text-[#aaa]">
          {articles.length} result{articles.length === 1 ? "" : "s"} for “{query}”
        </p>
      ) : null}
      <div className="mt-6 grid gap-x-4 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">
        {articles.map((article) => (
          <VideoCard key={article.slug} article={article} />
        ))}
      </div>
    </div>
  );
}
