import { ingestNews } from "@/lib/ingest";
import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 300;

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await ingestNews({ limitPerCategory: 4 });
  revalidatePath("/");
  revalidatePath("/trending");
  revalidatePath("/sitemap.xml");
  revalidatePath("/news-sitemap.xml");
  for (const slug of result.slugs) revalidatePath(`/news/${slug}`);
  return NextResponse.json(result);
}
