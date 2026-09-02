import { Pagination } from "@/components/Pagination";
import { VideoCard } from "@/components/VideoCard";
import { JsonLd, itemListJsonLd } from "@/lib/seo";
import { PAGE_SIZE, paginateItems, parsePage } from "@/lib/pagination";
import { SITE_NAME, getSiteUrl } from "@/lib/site";
import { ensureArticles, listPublicArticles, toFeedArticle } from "@/lib/store";
import { postedAt } from "@/lib/utils";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}): Promise<Metadata> {
  const { page: pageParam } = await searchParams;
  const page = parsePage(pageParam);
  const site = getSiteUrl();
  const canonical = page > 1 ? `${site}/latest?page=${page}` : `${site}/latest`;
  const title =
    page > 1 ? `Latest news · Page ${page}` : `Latest news — just published on ${SITE_NAME}`;
  const description =
    "The newest YuToday briefings, published as stories break across world, politics, business, technology, sports, and more.";

  return {
    title,
    description,
    alternates: { canonical },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
    openGraph: {
      type: "website",
      url: canonical,
      title,
      description,
      siteName: SITE_NAME,
    },
  };
}

export default async function LatestPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page: pageParam } = await searchParams;
  await ensureArticles();
  const newest = [...listPublicArticles()].sort(
    (a, b) => new Date(postedAt(b)).getTime() - new Date(postedAt(a)).getTime(),
  );
  const { items, page, totalPages, total } = paginateItems(
    newest,
    parsePage(pageParam),
    PAGE_SIZE,
  );

  return (
    <div className="py-3 sm:py-4">
      <JsonLd data={itemListJsonLd(items, "Latest YuToday publications")} />
      <h1 className="mb-2 text-2xl font-bold sm:text-3xl">Latest publications</h1>
      <p className="mb-6 text-sm text-[#aaa]">
        Newest briefings first
        {totalPages > 1
          ? ` · page ${page} of ${totalPages} · ${total.toLocaleString()} stories`
          : ` · ${total.toLocaleString()} stories`}
      </p>
      <div className="grid gap-x-4 gap-y-6 sm:grid-cols-2 sm:gap-y-8 xl:grid-cols-3 2xl:grid-cols-4">
        {items.map((article) => (
          <VideoCard key={article.slug} article={toFeedArticle(article)} />
        ))}
      </div>
      <Pagination page={page} totalPages={totalPages} basePath="/latest" />
    </div>
  );
}
