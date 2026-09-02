import { buildCoverSvg } from "@/lib/cover";
import { NextRequest } from "next/server";

export function GET(request: NextRequest) {
  const title = request.nextUrl.searchParams.get("t") || "YuToday briefing";
  const category = request.nextUrl.searchParams.get("c") || "world";
  const plain = request.nextUrl.searchParams.get("plain") === "1";
  const svg = buildCoverSvg(title, category, { plain });

  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
    },
  });
}
