import { getCategory } from "./categories";
import { coverSrc } from "./cover";
import { SITE_NAME, SITE_STAFF, SITE_TAGLINE, getSiteUrl } from "./site";
import type { Article } from "./types";
import { articlePlainText, postedAt, wordCount } from "./utils";

export function articleUrl(article: Article) {
  return `${getSiteUrl()}/news/${article.slug}`;
}

export function categoryUrl(slug: string) {
  return `${getSiteUrl()}/category/${slug}`;
}

export function websiteJsonLd() {
  const url = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url,
    description: SITE_TAGLINE,
    inLanguage: "en",
    potentialAction: {
      "@type": "SearchAction",
      target: `${url}/search?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
}

export function organizationJsonLd() {
  const url = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "NewsMediaOrganization",
    name: SITE_NAME,
    url,
    logo: `${url}/logo.svg`,
    foundingDate: "2026",
    sameAs: [],
    ethicsPolicy: `${url}/editorial-policy`,
    correctionsPolicy: `${url}/editorial-policy`,
    publishingPrinciples: `${url}/editorial-policy`,
  };
}

export function articleJsonLd(article: Article) {
  const url = articleUrl(article);
  const category = getCategory(article.category);
  return [
    {
      "@context": "https://schema.org",
      "@type": "NewsArticle",
      headline: article.title,
      description: article.metaDescription,
      inLanguage: "en",
      image: [
        article.thumbnail || `${getSiteUrl()}${coverSrc(article)}`,
      ],
      datePublished: postedAt(article),
      dateModified: article.updatedAt || postedAt(article),
      mainEntityOfPage: url,
      url,
      articleSection: category?.label || article.category,
      keywords: article.keywords.join(", "),
      wordCount: wordCount(articlePlainText(article)),
      author: {
        "@type": "Organization",
        name: SITE_STAFF,
        url: `${getSiteUrl()}/about`,
      },
      publisher: {
        "@type": "NewsMediaOrganization",
        name: SITE_NAME,
        url: getSiteUrl(),
        logo: {
          "@type": "ImageObject",
          url: `${getSiteUrl()}/logo.svg`,
        },
      },
      citation: article.sourceUrl,
      isAccessibleForFree: true,
      speakable: {
        "@type": "SpeakableSpecification",
        cssSelector: [".article-lead", ".article-title"],
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: getSiteUrl() },
        {
          "@type": "ListItem",
          position: 2,
          name: category?.label || "News",
          item: categoryUrl(article.category),
        },
        { "@type": "ListItem", position: 3, name: article.title, item: url },
      ],
    },
    article.faq.length
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: article.faq.map((item) => ({
            "@type": "Question",
            name: item.question,
            acceptedAnswer: {
              "@type": "Answer",
              text: item.answer,
            },
          })),
        }
      : null,
  ].filter(Boolean);
}

export function itemListJsonLd(articles: Article[], name: string) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    itemListElement: articles.slice(0, 20).map((article, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: articleUrl(article),
      name: article.title,
    })),
  };
}

export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
