import { ingestNews } from "@/lib/ingest";
import { revalidateSeo } from "@/lib/revalidate-seo";
import { after } from "next/server";
import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 300;

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  after(async () => {
    try {
      const result = await ingestNews({ maxPublish: Number(process.env.INGEST_MAX || 40) });
      revalidateSeo(result.slugs);
      console.log(
        `[cron] published=${result.published} skipped=${result.skipped} fetched=${result.fetched}`,
      );
      if (result.errors.length) console.error("[cron]", result.errors.join(" | "));
    } catch (error) {
      console.error("[cron] ingest failed", error);
    }
  });

  return NextResponse.json({ ok: true, started: true }, { status: 202 });
}
