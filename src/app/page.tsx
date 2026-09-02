import { LiveHome } from "@/components/LiveHome";
import { JsonLd, itemListJsonLd } from "@/lib/seo";
import { SITE_DESCRIPTION, SITE_NAME, getSiteUrl } from "@/lib/site";
import { ensureArticles, listLatestArticles, toFeedArticle } from "@/lib/store";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `${SITE_NAME} — Watch the latest news`,
  description:
    "Live news from the United States, Canada, Europe, Asia, Australia, and Africa. New briefings appear on this page as they are published.",
  alternates: { canonical: "/" },
  openGraph: {
    url: getSiteUrl(),
    title: `${SITE_NAME} — Watch the latest news`,
    description: SITE_DESCRIPTION,
  },
};

export default async function HomePage() {
  await ensureArticles();
  const latest = listLatestArticles(36).slice(0, 24);
  const articles = latest.map(toFeedArticle);

  return (
    <>
      <JsonLd data={itemListJsonLd(latest, "Latest YuToday briefings")} />
      <LiveHome initial={articles} />
    </>
  );
}
