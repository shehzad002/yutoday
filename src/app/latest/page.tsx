import Link from "next/link";
import { Pagination } from "@/components/Pagination";
import { VideoCard } from "@/components/VideoCard";
import { CATEGORIES } from "@/lib/categories";
import { articleImageUrl } from "@/lib/brand-images";
import { PAGE_SIZE, paginateItems, parsePage } from "@/lib/pagination";
import { JsonLd, articleUrl, itemListJsonLd } from "@/lib/seo";
import { SITE_NAME, getSiteUrl } from "@/lib/site";
import { ensureArticles, listPublicArticles, toFeedArticle } from "@/lib/store";
import { formatDate, formatTimeAgo, postedAt } from "@/lib/utils";
import type { Article } from "@/lib/types";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

function dayKey(iso: string) {
  const date = new Date(iso);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

function dayLabel(iso: string) {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86_400_000);
  const sameDay = (a: Date, b: Date) =>
    a.getUTCFullYear() === b.getUTCFullYear() &&
    a.getUTCMonth() === b.getUTCMonth() &&
    a.getUTCDate() === b.getUTCDate();
  if (sameDay(date, today)) return "Today";
  if (sameDay(date, yesterday)) return "Yesterday";
  return formatDate(iso);
}

function groupByDay(articles: Article[]) {
  const groups: { key: string; label: string; items: Article[] }[] = [];
  for (const article of articles) {
    const key = dayKey(postedAt(article));
    const current = groups[groups.length - 1];
    if (current?.key === key) {
      current.items.push(article);
    } else {
      groups.push({ key, label: dayLabel(postedAt(article)), items: [article] });
    }
  }
  return groups;
}

function latestPageJsonLd(articles: Article[], total: number, updatedAt: string) {
  const site = getSiteUrl();
  return [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      "@id": `${site}/latest#webpage`,
      url: `${site}/latest`,
      name: `Latest news publications — ${SITE_NAME}`,
      description:
        "Chronological archive of the newest YuToday news briefings, updated as stories are published.",
      isPartOf: { "@id": `${site}/#website` },
      about: { "@id": `${site}/#organization` },
      dateModified: updatedAt,
      inLanguage: "en",
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: Math.min(articles.length, 24),
        itemListOrder: "https://schema.org/ItemListOrderDescending",
        itemListElement: articles.slice(0, 24).map((article, index) => ({
          "@type": "ListItem",
          position: index + 1,
          url: articleUrl(article),
          name: article.title,
          image: articleImageUrl(article.slug),
          datePublished: postedAt(article),
        })),
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: site },
        { "@type": "ListItem", position: 2, name: "Latest publications", item: `${site}/latest` },
      ],
    },
    itemListJsonLd(articles, `Latest ${total.toLocaleString()} YuToday publications`),
  ];
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}): Promise<Metadata> {
  const { page: pageParam } = await searchParams;
  const page = parsePage(pageParam);
  await ensureArticles();
  const newest = listPublicArticles()[0];
  const freshest = newest ? postedAt(newest) : new Date().toISOString();
  const site = getSiteUrl();
  const canonical = page > 1 ? `${site}/latest?page=${page}` : `${site}/latest`;
  const title =
    page > 1
      ? `Latest news archive · Page ${page}`
      : `Latest news publications — newest stories first`;
  const description = newest
    ? `Browse YuToday’s chronological news archive. Newest briefing: “${newest.title}” (${formatTimeAgo(freshest)}). Updated continuously across world, politics, business, tech, and sports.`
    : "Browse YuToday’s chronological news archive of the newest briefings across world, politics, business, tech, and sports.";

  return {
    title,
    description,
    alternates: { canonical },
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
    openGraph: {
      type: "website",
      url: canonical,
      title,
      description,
      siteName: SITE_NAME,
    },
    other: {
      "article:modified_time": freshest,
    },
  };
}

export default async function LatestPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page: pageParam } = await searchParams;
  await ensureArticles();
  const newest = [...listPublicArticles()].sort(
    (a, b) => new Date(postedAt(b)).getTime() - new Date(postedAt(a)).getTime(),
  );
  const { items, page, totalPages, total } = paginateItems(
    newest,
    parsePage(pageParam),
    PAGE_SIZE,
  );
  const groups = groupByDay(items);
  const updatedAt = items[0] ? postedAt(items[0]) : new Date().toISOString();

  return (
    <div className="py-3 sm:py-4">
      {latestPageJsonLd(items, total, updatedAt).map((node, index) => (
        <JsonLd key={index} data={node} />
      ))}

      <nav aria-label="Breadcrumb" className="mb-3 text-xs text-[#aaa]">
        <ol className="flex flex-wrap items-center gap-1">
          <li>
            <Link href="/" className="hover:text-white hover:underline">
              Home
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li className="text-[#f1f1f1]">Latest publications</li>
        </ol>
      </nav>

      <h1 className="mb-2 text-2xl font-bold sm:text-3xl">Latest news publications</h1>
      <p className="max-w-3xl text-sm leading-6 text-[#cfcfcf] sm:text-base">
        This is YuToday’s chronological archive — every new briefing appears here as soon as it is
        published, newest first. Use it to catch what just broke across world, politics, business,
        technology, sports, and more.
      </p>
      <p className="mt-3 text-sm text-[#aaa]">
        Last updated {formatTimeAgo(updatedAt)} · {total.toLocaleString()} publications
        {totalPages > 1 ? ` · page ${page} of ${totalPages}` : ""}
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        {CATEGORIES.map((category) => (
          <Link
            key={category.slug}
            href={`/category/${category.slug}`}
            className="inline-flex min-h-10 items-center rounded-full bg-[#272727] px-3 text-xs font-semibold hover:bg-[#3f3f3f]"
          >
            {category.label}
          </Link>
        ))}
      </div>

      {/* Crawlable plain headline list — distinct from homepage card grid */}
      <section className="mt-8 rounded-2xl border border-[#303030] bg-[#181818] p-4 sm:p-5">
        <h2 className="text-base font-bold">Newest headlines</h2>
        <ol className="mt-3 space-y-3">
          {items.slice(0, 12).map((article, index) => (
            <li key={article.slug} className="border-b border-[#303030] pb-3 last:border-0 last:pb-0">
              <Link href={`/news/${article.slug}`} className="block hover:underline">
                <span className="mr-2 text-[#717171]">{index + 1}.</span>
                <span className="font-medium">{article.title}</span>
              </Link>
              <p className="mt-1 text-xs text-[#aaa]">
                {formatTimeAgo(postedAt(article))} · {article.category}
                <time className="sr-only" dateTime={postedAt(article)}>
                  {postedAt(article)}
                </time>
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-10">
        <h2 className="mb-4 text-base font-bold sm:text-lg">Browse by day</h2>
        <div className="space-y-10">
          {groups.map((group) => (
            <div key={group.key}>
              <h3 className="mb-4 text-sm font-bold tracking-wide text-[#ff4d4d] uppercase">
                {group.label}
              </h3>
              <div className="grid gap-x-4 gap-y-6 sm:grid-cols-2 sm:gap-y-8 xl:grid-cols-3 2xl:grid-cols-4">
                {group.items.map((article) => (
                  <VideoCard key={article.slug} article={toFeedArticle(article)} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <Pagination page={page} totalPages={totalPages} basePath="/latest" />
    </div>
  );
}
