import { ingestNews } from "@/lib/ingest";
import { revalidateSeo } from "@/lib/revalidate-seo";
import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await ingestNews({
      maxPublish: Number(process.env.INGEST_MAX || 12),
    });
    revalidateSeo(result.slugs);
    console.log(
      `[cron] published=${result.published} skipped=${result.skipped} fetched=${result.fetched}`,
    );
    if (result.errors.length) console.error("[cron]", result.errors.join(" | "));
    return NextResponse.json({
      ok: true,
      published: result.published,
      skipped: result.skipped,
      fetched: result.fetched,
      notes: result.notes,
      errors: result.errors,
      slugs: result.slugs,
    });
  } catch (error) {
    console.error("[cron] ingest failed", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "ingest failed" },
      { status: 500 },
    );
  }
}
