import { Pagination } from "@/components/Pagination";
import { VideoCard } from "@/components/VideoCard";
import { JsonLd, itemListJsonLd } from "@/lib/seo";
import { PAGE_SIZE, paginateItems, parsePage } from "@/lib/pagination";
import { ensureArticles, getTrending, toFeedArticle } from "@/lib/store";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}): Promise<Metadata> {
  const { page: pageParam } = await searchParams;
  const page = parsePage(pageParam);
  return {
    title: page > 1 ? `Trending news · Page ${page}` : "Trending news",
    description:
      "The freshest YuToday stories right now across world, tech, politics, and sports.",
    alternates: { canonical: page > 1 ? `/trending?page=${page}` : "/trending" },
  };
}

export default async function TrendingPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page: pageParam } = await searchParams;
  await ensureArticles();
  // Freshness-first ranking across the full public archive.
  const ranked = getTrending(10_000);
  const { items, page, totalPages, total } = paginateItems(
    ranked,
    parsePage(pageParam),
    PAGE_SIZE,
  );

  return (
    <div className="py-3 sm:py-4">
      <JsonLd data={itemListJsonLd(items, "Trending YuToday stories")} />
      <h1 className="mb-2 text-2xl font-bold sm:text-3xl">Trending</h1>
      <p className="mb-6 text-sm text-yn-muted">
        Ranked by how recently stories were published
        {totalPages > 1
          ? ` · page ${page} of ${totalPages} · ${total.toLocaleString()} stories`
          : ""}
      </p>
      <div className="grid gap-x-4 gap-y-6 sm:grid-cols-2 sm:gap-y-8 xl:grid-cols-3 2xl:grid-cols-4">
        {items.map((article) => (
          <VideoCard key={article.slug} article={toFeedArticle(article)} />
        ))}
      </div>
      <Pagination page={page} totalPages={totalPages} basePath="/trending" />
    </div>
  );
}
