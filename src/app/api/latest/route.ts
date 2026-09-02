import { listLatestArticles, toFeedArticle } from "@/lib/store";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  const region = request.nextUrl.searchParams.get("region") || "";
  const category = request.nextUrl.searchParams.get("category") || "";
  let articles = listLatestArticles(24);
  if (region) articles = articles.filter((article) => article.region === region);
  if (category) articles = articles.filter((article) => article.category === category);
  return NextResponse.json({
    updatedAt: Date.now(),
    articles: articles.slice(0, 32).map(toFeedArticle),
  });
}
