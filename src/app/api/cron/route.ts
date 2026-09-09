import { cleanupCatalogToKeepers } from "@/lib/cleanup-keep";
import { listKeptNewsSlugs } from "@/lib/keep-pages";
import { repairArticle } from "@/lib/repair-thin";
import { postRemoteArticle } from "@/lib/remote-catalog";
import { revalidateSeo } from "@/lib/revalidate-seo";
import { getArticle } from "@/lib/store";
import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

function authorized(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const auth = request.headers.get("authorization");
  const query = request.nextUrl.searchParams.get("secret");
  if (auth === `Bearer ${secret}` || query === secret) return true;
  if (request.headers.get("x-vercel-cron") === "1") return true;
  return false;
}

/** Keep-site mode: never publish new stories — only refresh keepers. */
export async function GET(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // Re-assert withdraw + light improve on a rotating slice.
    const cleanup = await cleanupCatalogToKeepers({ improveLimit: 8 });
    const keep = listKeptNewsSlugs();
    const offset = Number(request.nextUrl.searchParams.get("offset") || "0");
    const slice = keep.slice(offset, offset + 8);
    const slugs: string[] = [...cleanup.slugsImproved];
    let repaired = cleanup.improved;
    for (const slug of slice) {
      if (slugs.includes(slug)) continue;
      const article = await getArticle(slug);
      if (!article) continue;
      const next = await repairArticle(article);
      if (next) {
        await postRemoteArticle(next);
        repaired += 1;
        slugs.push(slug);
      }
    }
    revalidateSeo(slugs);
    return NextResponse.json({
      ok: true,
      publishing: false,
      repaired,
      withdrawn: cleanup.withdrawn,
      supportedWithdraw: cleanup.supportedWithdraw,
      slugs,
      note: "Ingest disabled — GSC keep-list mode only",
      failed: cleanup.failed,
    });
  } catch (error) {
    console.error("[cron] keep refresh failed", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "cron failed" },
      { status: 500 },
    );
  }
}
