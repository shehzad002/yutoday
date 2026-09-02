import { ensureArticles, listLatestArticles, toFeedArticle } from "@/lib/store";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  await ensureArticles();
  const region = request.nextUrl.searchParams.get("region") || "";
  const category = request.nextUrl.searchParams.get("category") || "";
  let articles = listLatestArticles(36);
  if (region) articles = articles.filter((article) => article.region === region);
  if (category) articles = articles.filter((article) => article.category === category);
  return NextResponse.json(
    {
      updatedAt: Date.now(),
      articles: articles.slice(0, 24).map(toFeedArticle),
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
      },
    },
  );
}
