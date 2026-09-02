import { LiveHome } from "@/components/LiveHome";
import { defaultOgImageUrl } from "@/lib/brand-images";
import { CATEGORIES, getCategory } from "@/lib/categories";
import { PAGE_SIZE, paginateItems, parsePage } from "@/lib/pagination";
import { JsonLd, categoryUrl, itemListJsonLd } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";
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
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { page: pageParam } = await searchParams;
  const category = getCategory(slug);
  if (!category) notFound();
  const page = parsePage(pageParam);
  const canonical =
    page > 1 ? `${categoryUrl(category.slug)}?page=${page}` : categoryUrl(category.slug);
  const title = page > 1 ? `${category.seoTitle} · Page ${page}` : category.seoTitle;

  return {
    title,
    description: category.description,
    alternates: { canonical },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      url: canonical,
      title,
      description: category.description,
      images: [{ url: defaultOgImageUrl(), width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: category.description,
      images: [defaultOgImageUrl()],
    },
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { slug } = await params;
  const { page: pageParam } = await searchParams;
  await ensureArticles();
  const category = getCategory(slug);
  if (!category) notFound();
  const { items, page, totalPages, total } = paginateItems(
    getArticlesByCategory(slug),
    parsePage(pageParam),
    PAGE_SIZE,
  );

  return (
    <>
      <JsonLd data={itemListJsonLd(items, `${category.label} news`)} />
      <LiveHome
        initial={items.map(toFeedArticle)}
        category={slug}
        page={page}
        totalPages={totalPages}
        total={total}
        basePath={`/category/${slug}`}
      />
    </>
  );
}
