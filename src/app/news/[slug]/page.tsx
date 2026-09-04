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

  const headline = article.seoTitle || article.title;
  const newsKeywords = [
    ...article.keywords,
    article.category,
    "latest news",
    "breaking news",
    SITE_NAME,
  ]
    .filter(Boolean)
    .slice(0, 10);

  return {
    title: { absolute: headline.includes(SITE_NAME) ? headline : `${headline} | ${SITE_NAME}` },
    description: article.metaDescription,
    keywords: newsKeywords,
    authors: [{ name: SITE_STAFF, url: "/about" }],
    creator: SITE_STAFF,
    publisher: SITE_NAME,
    category: "news",
    alternates: { canonical: articleUrl(article) },
    other: {
      news_keywords: newsKeywords.join(", "),
      "article:section": article.category,
      "article:published_time": postedAt(article),
      "article:modified_time": article.updatedAt || postedAt(article),
      "article:author": SITE_STAFF,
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
