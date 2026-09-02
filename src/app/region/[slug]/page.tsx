import { LiveHome } from "@/components/LiveHome";
import { PAGE_SIZE, paginateItems, parsePage } from "@/lib/pagination";
import { REGIONS, getRegion } from "@/lib/regions";
import { JsonLd, itemListJsonLd } from "@/lib/seo";
import { getArticlesByRegion, toFeedArticle, ensureArticles } from "@/lib/store";
import { getSiteUrl } from "@/lib/site";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";
export const dynamicParams = false;

export function generateStaticParams() {
  return REGIONS.map((region) => ({ slug: region.slug }));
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
  const region = getRegion(slug);
  if (!region) notFound();
  const page = parsePage(pageParam);
  const base = `${getSiteUrl()}/region/${region.slug}`;
  return {
    title: page > 1 ? `${region.label} news · Page ${page}` : `${region.label} news`,
    description: region.description,
    alternates: { canonical: page > 1 ? `${base}?page=${page}` : base },
  };
}

export default async function RegionPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { slug } = await params;
  const { page: pageParam } = await searchParams;
  await ensureArticles();
  const region = getRegion(slug);
  if (!region) notFound();
  const { items, page, totalPages, total } = paginateItems(
    getArticlesByRegion(slug),
    parsePage(pageParam),
    PAGE_SIZE,
  );

  return (
    <>
      <JsonLd data={itemListJsonLd(items, `${region.label} news`)} />
      <LiveHome
        initial={items.map(toFeedArticle)}
        region={slug}
        page={page}
        totalPages={totalPages}
        total={total}
        basePath={`/region/${slug}`}
      />
    </>
  );
}
