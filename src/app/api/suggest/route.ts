import { ensureArticles, listSearchableArticles } from "@/lib/store";
import { suggestSearch } from "@/lib/search";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") || "").trim();
  if (q.length < 2) {
    return NextResponse.json({ topics: [], stories: [] });
  }

  await ensureArticles();
  const suggestions = suggestSearch(listSearchableArticles(), q, 8);
  return NextResponse.json(suggestions, {
    headers: {
      "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120",
    },
  });
}
