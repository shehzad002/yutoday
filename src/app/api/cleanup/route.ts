import { cleanupCatalogToKeepers } from "@/lib/cleanup-keep";
import { keptNewsCount } from "@/lib/keep-pages";
import { revalidateSeo } from "@/lib/revalidate-seo";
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

export async function GET(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const improveLimit = Number(request.nextUrl.searchParams.get("limit") || "40");
  try {
    const result = await cleanupCatalogToKeepers({ improveLimit });
    revalidateSeo(result.slugsImproved);
    return NextResponse.json({
      ok: true,
      keepCount: keptNewsCount(),
      ...result,
    });
  } catch (error) {
    console.error("[cleanup]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "cleanup failed" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  return GET(request);
}
