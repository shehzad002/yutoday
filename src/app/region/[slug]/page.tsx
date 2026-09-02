import { LiveHome } from "@/components/LiveHome";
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
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const region = getRegion(slug);
  if (!region) notFound();
  return {
    title: `${region.label} news`,
    description: region.description,
    alternates: { canonical: `${getSiteUrl()}/region/${region.slug}` },
  };
}

export default async function RegionPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  await ensureArticles();
  const region = getRegion(slug);
  if (!region) notFound();
  const articles = getArticlesByRegion(slug).slice(0, 24);

  return (
    <>
      <JsonLd data={itemListJsonLd(articles, `${region.label} news`)} />
      <LiveHome initial={articles.map(toFeedArticle)} region={slug} />
    </>
  );
}
