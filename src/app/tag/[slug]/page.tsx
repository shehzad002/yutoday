import { Pagination } from "@/components/Pagination";
import { VideoCard } from "@/components/VideoCard";
import { PAGE_SIZE, paginateItems, parsePage } from "@/lib/pagination";
import { ensureArticles, getArticlesByTag } from "@/lib/store";
import { SITE_NAME, getSiteUrl } from "@/lib/site";
import { slugify } from "@/lib/utils";
import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";

export const dynamic = "force-dynamic";

const INDEXABLE_TAG_MIN = 5;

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
  const normalized = slugify(decodeURIComponent(slug));
  const page = parsePage(pageParam);
  await ensureArticles();
  const total = getArticlesByTag(normalized).length;
  const path = page > 1 ? `/tag/${normalized}?page=${page}` : `/tag/${normalized}`;
  const url = `${getSiteUrl()}${path}`;
  const thin = total < INDEXABLE_TAG_MIN;
  return {
    title: page > 1 ? `#${normalized} news · Page ${page}` : `#${normalized} news`,
    description: `YuToday briefings tagged ${normalized}.`,
    alternates: { canonical: path },
    robots: thin
      ? { index: false, follow: true }
      : { index: true, follow: true },
    openGraph: {
      type: "website",
      url,
      title: `#${normalized} news | ${SITE_NAME}`,
      description: `YuToday briefings tagged ${normalized}.`,
      siteName: SITE_NAME,
    },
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
  const normalized = slugify(decodeURIComponent(slug));
  if (!normalized) permanentRedirect("/");
  if (slug !== normalized) {
    const page = parsePage(pageParam);
    permanentRedirect(page > 1 ? `/tag/${normalized}?page=${page}` : `/tag/${normalized}`);
  }
  await ensureArticles();
  const { items, page, totalPages, total } = paginateItems(
    getArticlesByTag(normalized),
    parsePage(pageParam),
    PAGE_SIZE,
  );

  return (
    <div className="py-4">
      <h1 className="text-3xl font-bold">#{normalized}</h1>
      <p className="mt-2 mb-6 text-sm text-yn-muted">
        {total.toLocaleString()} tagged briefings
        {totalPages > 1 ? ` · page ${page} of ${totalPages}` : ""}
        {total < INDEXABLE_TAG_MIN
          ? " · this tag is too thin to index until more stories land"
          : ""}
      </p>
      <div className="grid gap-x-4 gap-y-8 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {items.map((article) => (
          <VideoCard key={article.slug} article={article} />
        ))}
      </div>
      <Pagination page={page} totalPages={totalPages} basePath={`/tag/${normalized}`} />
    </div>
  );
}
