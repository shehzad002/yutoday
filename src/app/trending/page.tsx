import { Pagination } from "@/components/Pagination";
import { VideoCard } from "@/components/VideoCard";
import { JsonLd, itemListJsonLd } from "@/lib/seo";
import { PAGE_SIZE, paginateItems, parsePage } from "@/lib/pagination";
import { ensureArticles, listPublicArticles } from "@/lib/store";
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
    title: page > 1 ? `Trending news videos · Page ${page}` : "Trending news videos",
    description:
      "The YuToday stories gaining views right now across world, tech, politics, and sports.",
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
  // Rank full archive by the same trending heuristic, then paginate.
  const ranked = [...listPublicArticles()].sort((a, b) => {
    const recencyA = Date.now() - new Date(a.updatedAt || a.publishedAt).getTime();
    const recencyB = Date.now() - new Date(b.updatedAt || b.publishedAt).getTime();
    const scoreA = a.views / 100 + 1 / (1 + recencyA / 36e5);
    const scoreB = b.views / 100 + 1 / (1 + recencyB / 36e5);
    return scoreB - scoreA;
  });
  const { items, page, totalPages, total } = paginateItems(
    ranked,
    parsePage(pageParam),
    PAGE_SIZE,
  );

  return (
    <div className="py-4">
      <JsonLd data={itemListJsonLd(items, "Trending YuToday stories")} />
      <h1 className="mb-2 text-3xl font-bold">Trending</h1>
      <p className="mb-6 text-sm text-[#aaa]">
        Ranked by views and recency
        {totalPages > 1 ? ` · page ${page} of ${totalPages} · ${total.toLocaleString()} stories` : ""}
      </p>
      <div className="grid gap-x-4 gap-y-8 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {items.map((article) => (
          <VideoCard key={article.slug} article={article} />
        ))}
      </div>
      <Pagination page={page} totalPages={totalPages} basePath="/trending" />
    </div>
  );
}
