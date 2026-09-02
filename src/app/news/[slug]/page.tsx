import { ArticleBody } from "@/components/ArticleBody";
import { JsonLd, articleJsonLd, articleUrl } from "@/lib/seo";
import { coverSrc } from "@/lib/cover";
import { getSiteUrl } from "@/lib/site";
import { ensureArticles, getArticle, getRelated } from "@/lib/store";
import { postedAt } from "@/lib/utils";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";
export const dynamicParams = true;

export function generateStaticParams() {
  // Render story pages on demand so deploys stay fast as the archive grows.
  return [];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  await ensureArticles();
  const article = await getArticle(slug);
  if (!article) notFound();

  return {
    title: article.seoTitle || article.title,
    description: article.metaDescription,
    keywords: article.keywords,
    alternates: { canonical: articleUrl(article) },
    openGraph: {
      type: "article",
      title: article.title,
      description: article.metaDescription,
      url: articleUrl(article),
      publishedTime: postedAt(article),
      modifiedTime: article.updatedAt || postedAt(article),
      section: article.category,
      tags: article.tags,
      images: [
        {
          url: article.thumbnail || `${getSiteUrl()}${coverSrc(article)}`,
          alt: article.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: article.title,
      description: article.metaDescription,
      images: [article.thumbnail || `${getSiteUrl()}${coverSrc(article)}`],
    },
  };
}

export default async function NewsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  await ensureArticles();
  const article = await getArticle(slug);
  if (!article) notFound();
  const related = getRelated(article, 8);

  return (
    <div className="py-4">
      {articleJsonLd(article).map((node, index) => (
        <JsonLd key={index} data={node} />
      ))}
      <ArticleBody article={article} related={related} />
    </div>
  );
}
