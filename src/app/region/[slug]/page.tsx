import { LiveHome } from "@/components/LiveHome";
import { parsePage } from "@/lib/pagination";
import { REGIONS, getRegion } from "@/lib/regions";
import { JsonLd, itemListJsonLd } from "@/lib/seo";
import { getFeedPage, toFeedArticle } from "@/lib/store";
import { SITE_NAME, getSiteUrl } from "@/lib/site";
import { defaultOgImageUrl } from "@/lib/brand-images";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const revalidate = 30;
export const dynamicParams = true;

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
  const canonical = page > 1 ? `${base}?page=${page}` : base;
  const title = page > 1 ? `${region.label} news · Page ${page}` : `${region.label} news`;
  return {
    title,
    description: region.description,
    alternates: { canonical },
    openGraph: {
      type: "website",
      url: canonical,
      title,
      description: region.description,
      siteName: SITE_NAME,
      images: [{ url: defaultOgImageUrl(), width: 1200, height: 630, alt: title }],
    },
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
  const region = getRegion(slug);
  if (!region) notFound();
  const { items, page, totalPages, total } = await getFeedPage({
    page: parsePage(pageParam),
    region: slug,
  });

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
