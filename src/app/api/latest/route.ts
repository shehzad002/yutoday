import { PAGE_SIZE, paginateItems, parsePage } from "@/lib/pagination";
import {
  ensureArticles,
  getArticlesByCategory,
  getArticlesByRegion,
  listPublicArticles,
  toFeedArticle,
} from "@/lib/store";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  await ensureArticles();
  const region = request.nextUrl.searchParams.get("region") || "";
  const category = request.nextUrl.searchParams.get("category") || "";
  const page = parsePage(request.nextUrl.searchParams.get("page") || "1");

  let articles = listPublicArticles();
  if (region) articles = getArticlesByRegion(region);
  if (category) articles = getArticlesByCategory(category);

  const result = paginateItems(articles, page, PAGE_SIZE);
  return NextResponse.json(
    {
      updatedAt: Date.now(),
      page: result.page,
      totalPages: result.totalPages,
      total: result.total,
      articles: result.items.map(toFeedArticle),
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
      },
    },
  );
}
