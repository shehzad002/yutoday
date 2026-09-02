import { ensureArticles, incrementViews, listArticles } from "@/lib/store";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const slug = request.nextUrl.searchParams.get("slug") || "";
  if (slug) {
    await ensureArticles();
    const article = listArticles().find((item) => item.slug === slug);
    return NextResponse.json({ views: article?.views ?? 0 });
  }
  await ensureArticles();
  const views = Object.fromEntries(listArticles().map((article) => [article.slug, article.views]));
  return NextResponse.json({ views });
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const slug = typeof body.slug === "string" ? body.slug : "";
  if (!slug) return NextResponse.json({ error: "Missing slug" }, { status: 400 });
  const views = incrementViews(slug);
  return NextResponse.json({ views });
}
