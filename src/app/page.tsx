import { LiveHome } from "@/components/LiveHome";
import { defaultOgImageUrl } from "@/lib/brand-images";
import { JsonLd, itemListJsonLd } from "@/lib/seo";
import { SITE_DESCRIPTION, SITE_NAME, getSiteUrl } from "@/lib/site";
import { PAGE_SIZE, paginateItems, parsePage } from "@/lib/pagination";
import { ensureArticles, listPublicArticles, toFeedArticle } from "@/lib/store";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}): Promise<Metadata> {
  const { page: pageParam } = await searchParams;
  const page = parsePage(pageParam);
  const site = getSiteUrl();
  const canonical = page > 1 ? `${site}/?page=${page}` : `${site}/`;
  const title =
    page > 1
      ? `${SITE_NAME} — Latest news · Page ${page}`
      : `${SITE_NAME} — Watch the latest news`;
  const description =
    "Live news from the United States, Canada, Europe, Asia, Australia, and Africa. New briefings appear on this page as they are published — see /latest for the newest publications.";
  return {
    title,
    description,
    alternates: {
      canonical,
      types: {
        "application/rss+xml": `${site}/feed.xml`,
      },
    },
    openGraph: {
      type: "website",
      url: canonical,
      title,
      description: SITE_DESCRIPTION,
      images: [
        {
          url: defaultOgImageUrl(),
          width: 1200,
          height: 630,
          alt: title,
          type: "image/png",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [defaultOgImageUrl()],
    },
  };
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page: pageParam } = await searchParams;
  await ensureArticles();
  const archive = listPublicArticles();
  const { items, page, totalPages, total } = paginateItems(archive, parsePage(pageParam), PAGE_SIZE);

  return (
    <>
      <JsonLd data={itemListJsonLd(items, "Latest YuToday briefings")} />
      <LiveHome
        initial={items.map(toFeedArticle)}
        page={page}
        totalPages={totalPages}
        total={total}
        basePath="/"
      />
    </>
  );
}
