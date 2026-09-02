import { LiveHome } from "@/components/LiveHome";
import { CATEGORIES, getCategory } from "@/lib/categories";
import { JsonLd, categoryUrl, itemListJsonLd } from "@/lib/seo";
import { getArticlesByCategory, toFeedArticle, ensureArticles } from "@/lib/store";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";
export const dynamicParams = false;

export function generateStaticParams() {
  return CATEGORIES.map((category) => ({ slug: category.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const category = getCategory(slug);
  if (!category) notFound();

  return {
    title: category.seoTitle,
    description: category.description,
    alternates: { canonical: categoryUrl(category.slug) },
  };
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  await ensureArticles();
  const category = getCategory(slug);
  if (!category) notFound();
  const articles = getArticlesByCategory(slug).slice(0, 24);

  return (
    <>
      <JsonLd data={itemListJsonLd(articles, `${category.label} news`)} />
      <LiveHome initial={articles.map(toFeedArticle)} category={slug} />
    </>
  );
}
