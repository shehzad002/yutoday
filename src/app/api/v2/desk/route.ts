import { get, put } from "@vercel/blob";
import { after, NextRequest, NextResponse } from "next/server";
import {
  v2CronMaxDiscover,
  v2CronMaxResearch,
  v2DeskCronEnabled,
} from "@/lib/v2/config";
import { runV2Pipeline } from "@/lib/v2/pipeline";
import { listReadyDrafts } from "@/lib/v2/store";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

const DESK_LOCK = "v2-drafts/desk-lock.json";
const LOCK_TTL_MS = 45 * 60 * 1000;

function authorized(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const auth = request.headers.get("authorization");
  const query = request.nextUrl.searchParams.get("secret");
  if (auth === `Bearer ${secret}` || query === secret) return true;
  return request.headers.get("x-vercel-cron") === "1";
}

async function acquireDeskLock(): Promise<boolean> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return true;
  try {
    const existing = await get(DESK_LOCK, { access: "private", useCache: false });
    if (existing?.statusCode === 200 && existing.stream) {
      const reader = existing.stream.getReader();
      const chunks: Uint8Array[] = [];
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) chunks.push(value);
      }
      const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8")) as { at?: string };
      if (parsed.at && Date.now() - new Date(parsed.at).getTime() < LOCK_TTL_MS) {
        return false;
      }
    }
  } catch {
    /* no lock yet */
  }
  await put(DESK_LOCK, JSON.stringify({ at: new Date().toISOString() }), {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
    allowOverwrite: true,
  });
  return true;
}

async function releaseDeskLock() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return;
  await put(DESK_LOCK, JSON.stringify({ at: null, doneAt: new Date().toISOString() }), {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
    allowOverwrite: true,
  });
}

/**
 * Scheduled desk run: discover → research → write → queue for human review.
 * Returns immediately so Cloudflare does not 524 the cron ping; the pipeline
 * continues in the background for up to maxDuration. Nothing publishes here —
 * approval happens in /admin/review.
 */
export async function GET(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!v2DeskCronEnabled()) {
    return NextResponse.json({ ok: false, reason: "V2_DESK_CRON=false" });
  }

  const locked = await acquireDeskLock();
  if (!locked) {
    return NextResponse.json({ ok: true, skipped: true, reason: "desk_already_running" });
  }

  process.env.V2_FULL_PUBLISHER_FEEDS = "true";

  after(async () => {
    try {
      const stats = await runV2Pipeline({
        maxDiscover: v2CronMaxDiscover(),
        maxResearch: v2CronMaxResearch(),
      });
      const ready = await listReadyDrafts();
      console.info("[v2-desk] finished", {
        newReady: stats.ready,
        queued: ready.length,
        researched: stats.researched,
      });
    } catch (error) {
      console.error("[v2-desk] failed", error);
    } finally {
      await releaseDeskLock();
    }
  });

  return NextResponse.json({
    ok: true,
    started: true,
    message: "Desk run started — check /admin/review in a few minutes.",
  });
}
