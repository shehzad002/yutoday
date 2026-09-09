import { parsePage } from "@/lib/pagination";
import { getFeedPage, toFeedArticle } from "@/lib/store";
import { NextRequest, NextResponse } from "next/server";

export const revalidate = 30;

export async function GET(request: NextRequest) {
  const region = request.nextUrl.searchParams.get("region") || "";
  const category = request.nextUrl.searchParams.get("category") || "";
  const page = parsePage(request.nextUrl.searchParams.get("page") || "1");
  const result = await getFeedPage({
    page,
    region: region || undefined,
    category: category || undefined,
  });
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
