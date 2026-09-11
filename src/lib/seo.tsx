import { articleImageUrl, publisherLogoUrl } from "./brand-images";
import { getCategory } from "./categories";
import type { Metadata } from "next";
import { defaultOgImageUrl } from "./brand-images";
import { CONTACT_EMAIL, SITE_NAME, SITE_TAGLINE, getSiteUrl } from "./site";
import type { Article } from "./types";
import { articlePlainText, modifiedAt, postedAt, wordCount } from "./utils";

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
    "@id": `${url}/#website`,
    name: SITE_NAME,
    url,
    description: SITE_TAGLINE,
    inLanguage: "en",
    publisher: { "@id": `${url}/#organization` },
    image: publisherLogoUrl(),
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
    "@id": `${url}/#organization`,
    name: SITE_NAME,
    url,
    logo: {
      "@type": "ImageObject",
      url: publisherLogoUrl(),
      width: 512,
      height: 512,
    },
    image: publisherLogoUrl(),
    foundingDate: "2026-01-01",
    sameAs: [],
    knowsAbout: [
      "breaking news",
      "world news",
      "business news",
      "politics",
      "technology",
    ],
    contactPoint: [
      {
        "@type": "ContactPoint",
        contactType: "editorial",
        email: CONTACT_EMAIL,
        url: `${url}/contact`,
      },
    ],
    ethicsPolicy: `${url}/editorial-policy`,
    correctionsPolicy: `${url}/editorial-policy`,
    publishingPrinciples: `${url}/editorial-policy`,
  };
}

export function articleJsonLd(article: Article) {
  const url = articleUrl(article);
  const category = getCategory(article.category);
  const imageUrl = articleImageUrl(article.slug);
  const body = articlePlainText(article);
  const site = getSiteUrl();

  return [
    {
      "@context": "https://schema.org",
      "@type": "NewsArticle",
      "@id": `${url}#article`,
      headline: article.title.slice(0, 110),
      alternativeHeadline: article.seoTitle || `${article.title} — latest update`,
      description: article.metaDescription,
      inLanguage: "en-US",
      genre: "news",
      thumbnailUrl: imageUrl,
      image: [
        {
          "@type": "ImageObject",
          url: imageUrl,
          width: 1200,
          height: 630,
        },
      ],
      datePublished: postedAt(article),
      dateModified: modifiedAt(article),
      dateline: article.region || "World",
      mainEntityOfPage: {
        "@type": "WebPage",
        "@id": url,
      },
      isPartOf: { "@id": `${site}/#website` },
      url,
      articleSection: category?.label || article.category,
      keywords: [...(article.keywords || []), category?.label || "", "latest news"]
        .filter(Boolean)
        .join(", "),
      wordCount: wordCount(body),
      articleBody: body.slice(0, 5000),
      about: (article.keywords || []).slice(0, 4).map((keyword) => ({
        "@type": "Thing",
        name: keyword,
      })),
      author: {
        "@type": "NewsMediaOrganization",
        "@id": `${site}/#organization`,
        name: SITE_NAME,
        url: site,
      },
      publisher: {
        "@id": `${site}/#organization`,
        "@type": "NewsMediaOrganization",
        name: SITE_NAME,
        url: site,
        logo: {
          "@type": "ImageObject",
          url: publisherLogoUrl(),
          width: 512,
          height: 512,
        },
      },
      citation: article.sourceUrl,
      ...(article.video
        ? {
            video: {
              "@type": "VideoObject",
              name: article.title,
              description: article.metaDescription,
              thumbnailUrl: imageUrl,
              embedUrl:
                article.video.provider === "youtube"
                  ? `https://www.youtube-nocookie.com/embed/${article.video.id}`
                  : `https://player.vimeo.com/video/${article.video.id}`,
              contentUrl: article.video.url,
              uploadDate: postedAt(article),
            },
          }
        : {}),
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
        { "@type": "ListItem", position: 1, name: "Home", item: site },
        {
          "@type": "ListItem",
          position: 2,
          name: category?.label || "News",
          item: categoryUrl(article.category),
        },
        { "@type": "ListItem", position: 3, name: article.title, item: url },
      ],
    },
    (article.faq || []).length
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: (article.faq || []).map((item) => ({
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

export function staticPageMetadata({
  title,
  description,
  path,
}: {
  title: string;
  description: string;
  path: string;
}): Metadata {
  const url = `${getSiteUrl()}${path}`;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      url,
      title,
      description,
      siteName: SITE_NAME,
      images: [{ url: defaultOgImageUrl(), width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [defaultOgImageUrl()],
    },
  };
}

export function collectionPageJsonLd(name: string, description: string, path = "/") {
  const site = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name,
    description,
    url: `${site}${path}`,
    isPartOf: { "@id": `${site}/#website` },
    about: { "@type": "Thing", name: "Latest news" },
    inLanguage: "en-US",
  };
}

export function itemListJsonLd(articles: Article[], name: string) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    numberOfItems: Math.min(articles.length, 20),
    itemListElement: articles.slice(0, 20).map((article, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: articleUrl(article),
      name: article.title,
      image: articleImageUrl(article.slug),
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
