import { incrementViews, listArticles } from "@/lib/store";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const slug = request.nextUrl.searchParams.get("slug") || "";
  const views = Object.fromEntries(listArticles().map((article) => [article.slug, article.views]));
  if (!slug) return NextResponse.json({ views });
  return NextResponse.json({ views: views[slug] ?? 0 });
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const slug = typeof body.slug === "string" ? body.slug : "";
  if (!slug) return NextResponse.json({ error: "Missing slug" }, { status: 400 });
  const views = incrementViews(slug);
  return NextResponse.json({ views });
}
