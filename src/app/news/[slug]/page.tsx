import { ArticleBody } from "@/components/ArticleBody";
import { articleImageUrl } from "@/lib/brand-images";
import { JsonLd, articleJsonLd, articleUrl } from "@/lib/seo";
import { SITE_NAME, SITE_STAFF } from "@/lib/site";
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

  const image = {
    url: articleImageUrl(article.slug),
    width: 1200,
    height: 630,
    alt: article.title,
    type: "image/jpeg",
  };

  return {
    title: article.seoTitle || article.title,
    description: article.metaDescription,
    keywords: article.keywords,
    authors: [{ name: SITE_STAFF }],
    creator: SITE_STAFF,
    publisher: SITE_NAME,
    alternates: { canonical: articleUrl(article) },
    other: {
      news_keywords: article.keywords.slice(0, 8).join(", ") || article.tags.slice(0, 8).join(", "),
      "parsely-title": article.title,
      "parsely-section": article.category,
      "parsely-pub-date": postedAt(article),
    },
    openGraph: {
      type: "article",
      siteName: SITE_NAME,
      locale: "en_US",
      title: article.title,
      description: article.metaDescription,
      url: articleUrl(article),
      publishedTime: postedAt(article),
      modifiedTime: article.updatedAt || postedAt(article),
      section: article.category,
      tags: article.tags,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: article.title,
      description: article.metaDescription,
      images: [image.url],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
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
