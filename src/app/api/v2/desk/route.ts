import { NextRequest, NextResponse } from "next/server";
import {
  v2CronMaxDiscover,
  v2CronMaxResearch,
  v2DeskCronEnabled,
} from "@/lib/v2/config";
import { runV2Pipeline } from "@/lib/v2/pipeline";
import { listReadyDrafts } from "@/lib/v2/store";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

function authorized(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const auth = request.headers.get("authorization");
  const query = request.nextUrl.searchParams.get("secret");
  if (auth === `Bearer ${secret}` || query === secret) return true;
  return request.headers.get("x-vercel-cron") === "1";
}

/**
 * Scheduled desk run: discover → research → write → queue for human review.
 * Nothing publishes here — approval happens in /admin/review.
 */
export async function GET(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!v2DeskCronEnabled()) {
    return NextResponse.json({ ok: false, reason: "V2_DESK_CRON=false" });
  }

  process.env.V2_FULL_PUBLISHER_FEEDS = "true";

  const stats = await runV2Pipeline({
    maxDiscover: v2CronMaxDiscover(),
    maxResearch: v2CronMaxResearch(),
  });

  const ready = await listReadyDrafts();
  return NextResponse.json({
    ok: true,
    queued: ready.length,
    newReady: stats.ready,
    published: stats.published,
    notes: stats.notes.filter((n) => n.includes("publish_blocked") || n.startsWith("DRY_RUN")),
    titles: ready.slice(0, 10).map((d) => ({
      title: d.title.slice(0, 100),
      country: d.primaryCountry,
      quality: d.qualityScore,
    })),
  });
}
