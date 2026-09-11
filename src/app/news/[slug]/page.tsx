import { ArticleBody } from "@/components/ArticleBody";
import { articleImageUrl } from "@/lib/brand-images";
import {
  articleHasReadableBody,
  repairArticle,
  shouldHideArticle,
} from "@/lib/repair-thin";
import { JsonLd, articleJsonLd, articleUrl } from "@/lib/seo";
import { SITE_NAME, SITE_STAFF } from "@/lib/site";
import { isThinArticle } from "@/lib/source-article";
import { getArticle, getRelated } from "@/lib/store";
import { postedAt } from "@/lib/utils";
import type { Metadata } from "next";
import { after } from "next/server";
import { notFound } from "next/navigation";

export const revalidate = 60;
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticle(slug);
  // Never 404 metadata for thin stories — only missing / non-news.
  if (!article || shouldHideArticle(article)) notFound();

  const image = {
    url: articleImageUrl(article.slug),
    width: 1200,
    height: 630,
    alt: article.title,
    type: "image/jpeg",
  };

  const headline = article.seoTitle || article.title;
  const newsKeywords = [
    ...(article.keywords || []),
    article.category,
    "latest news",
    "breaking news",
    SITE_NAME,
  ]
    .filter(Boolean)
    .slice(0, 10);

  return {
    title: { absolute: headline.includes(SITE_NAME) ? headline : `${headline} | ${SITE_NAME}` },
    description: article.metaDescription || article.excerpt || article.title,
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
    },
    openGraph: {
      type: "article",
      siteName: SITE_NAME,
      locale: "en_US",
      title: article.title,
      description: article.metaDescription || article.excerpt || article.title,
      url: articleUrl(article),
      publishedTime: postedAt(article),
      modifiedTime: article.updatedAt || postedAt(article),
      section: article.category,
      tags: article.tags || [],
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: article.title,
      description: article.metaDescription || article.excerpt || article.title,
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
        ...(article.video ? { "max-video-preview": -1 } : {}),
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
  const article = await getArticle(slug);
  if (!article) notFound();

  // Quizzes / empty shells only — keep every other stored story online.
  if (shouldHideArticle(article) && !articleHasReadableBody(article)) {
    after(async () => {
      try {
        await repairArticle(article);
      } catch (error) {
        console.error("[news] background repair failed", slug, error);
      }
    });
    notFound();
  }

  // Restore public visibility + enrich thin copy without taking the page down.
  if (article.onDemand || isThinArticle(article) || !articleHasReadableBody(article)) {
    after(async () => {
      try {
        await repairArticle(article);
      } catch (error) {
        console.error("[news] background restore failed", slug, error);
      }
    });
  }

  const related = await getRelated(article, 8);

  return (
    <div className="py-4">
      {articleJsonLd(article).map((node, index) => (
        <JsonLd key={index} data={node} />
      ))}
      <ArticleBody article={article} related={related} />
    </div>
  );
}
