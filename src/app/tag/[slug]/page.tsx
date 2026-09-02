import { Pagination } from "@/components/Pagination";
import { VideoCard } from "@/components/VideoCard";
import { PAGE_SIZE, paginateItems, parsePage } from "@/lib/pagination";
import { ensureArticles, getArticlesByTag } from "@/lib/store";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { page: pageParam } = await searchParams;
  const page = parsePage(pageParam);
  const canonical = page > 1 ? `/tag/${slug}?page=${page}` : `/tag/${slug}`;
  return {
    title: page > 1 ? `#${slug} news · Page ${page}` : `#${slug} news`,
    description: `YuToday briefings tagged ${slug}.`,
    alternates: { canonical },
  };
}

export default async function TagPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { slug } = await params;
  const { page: pageParam } = await searchParams;
  await ensureArticles();
  const { items, page, totalPages, total } = paginateItems(
    getArticlesByTag(slug),
    parsePage(pageParam),
    PAGE_SIZE,
  );

  return (
    <div className="py-4">
      <h1 className="text-3xl font-bold">#{slug}</h1>
      <p className="mt-2 mb-6 text-sm text-yn-muted">
        {total.toLocaleString()} tagged briefings
        {totalPages > 1 ? ` · page ${page} of ${totalPages}` : ""}
      </p>
      <div className="grid gap-x-4 gap-y-8 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {items.map((article) => (
          <VideoCard key={article.slug} article={article} />
        ))}
      </div>
      <Pagination page={page} totalPages={totalPages} basePath={`/tag/${slug}`} />
    </div>
  );
}
