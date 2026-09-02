import { VideoCard } from "@/components/VideoCard";
import { JsonLd, itemListJsonLd } from "@/lib/seo";
import { ensureArticles, getTrending } from "@/lib/store";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Trending news videos",
  description: "The YuToday stories gaining views right now across world, tech, politics, and sports.",
  alternates: { canonical: "/trending" },
};

export default async function TrendingPage() {
  await ensureArticles();
  const articles = getTrending(24);

  return (
    <div className="py-4">
      <JsonLd data={itemListJsonLd(articles, "Trending YuToday stories")} />
      <h1 className="mb-2 text-3xl font-bold">Trending</h1>
      <p className="mb-6 text-sm text-[#aaa]">Ranked by views and recency.</p>
      <div className="grid gap-x-4 gap-y-8 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {articles.map((article) => (
          <VideoCard key={article.slug} article={article} />
        ))}
      </div>
    </div>
  );
}
