import { ingestNews } from "@/lib/ingest";
import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";

function authorized(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = request.headers.get("authorization");
  const query = request.nextUrl.searchParams.get("secret");
  return header === `Bearer ${secret}` || query === secret;
}

export async function POST(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const result = await ingestNews({
    limitPerCategory: body.limitPerCategory,
    categories: body.categories,
  });

  revalidatePath("/");
  revalidatePath("/trending");
  revalidatePath("/sitemap.xml");
  result.slugs.forEach((slug) => revalidatePath(`/news/${slug}`));

  return NextResponse.json(result);
}

export async function GET(request: NextRequest) {
  return POST(request);
}
