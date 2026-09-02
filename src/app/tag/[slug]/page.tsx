import { VideoCard } from "@/components/VideoCard";
import { getArticlesByTag, listArticles } from "@/lib/store";
import type { Metadata } from "next";

export const revalidate = 60;

export function generateStaticParams() {
  const tags = new Set(listArticles().flatMap((article) => article.tags));
  return [...tags].map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return {
    title: `#${slug} news`,
    description: `YuToday briefings tagged ${slug}.`,
    alternates: { canonical: `/tag/${slug}` },
  };
}

export default async function TagPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const articles = getArticlesByTag(slug);

  return (
    <div className="py-4">
      <h1 className="text-3xl font-bold">#{slug}</h1>
      <p className="mt-2 mb-6 text-sm text-[#aaa]">{articles.length} tagged briefings</p>
      <div className="grid gap-x-4 gap-y-8 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {articles.map((article) => (
          <VideoCard key={article.slug} article={article} />
        ))}
      </div>
    </div>
  );
}
