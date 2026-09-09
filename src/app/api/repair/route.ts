import { cleanupCatalogToKeepers } from "@/lib/cleanup-keep";
import { keepModeEnabled } from "@/lib/keep-pages";
import { repairThinArticles, restoreDemotedArticles } from "@/lib/repair-thin";
import { newsApiEnabled } from "@/lib/remote-catalog";
import { revalidateSeo } from "@/lib/revalidate-seo";
import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

function authorized(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = request.headers.get("authorization");
  const query = request.nextUrl.searchParams.get("secret");
  if (header === `Bearer ${secret}` || query === secret) return true;
  if (request.headers.get("x-vercel-cron") === "1") return true;
  return false;
}

export async function GET(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    if (!newsApiEnabled()) {
      return NextResponse.json({ error: "NEWS_API not configured" }, { status: 500 });
    }
    if (keepModeEnabled()) {
      const result = await cleanupCatalogToKeepers({
        improveLimit: Number(request.nextUrl.searchParams.get("limit") || "24"),
      });
      revalidateSeo(result.slugsImproved);
      return NextResponse.json({ ok: true, keepMode: true, ...result });
    }
    const restore = await restoreDemotedArticles({ limit: 200 });
    const repair = await repairThinArticles({
      limit: Math.min(40, Number(request.nextUrl.searchParams.get("limit") || "24")),
      page: Number(request.nextUrl.searchParams.get("page") || "1"),
    });
    revalidateSeo([...restore.slugs, ...repair.slugs]);
    return NextResponse.json({ ok: true, restore, repair });
  } catch (error) {
    console.error("[repair]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "repair failed" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  return GET(request);
}
