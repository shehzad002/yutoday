import { fetchUpstreamImage } from "@/lib/fetch-image";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("u") || "";
  const image = await fetchUpstreamImage(raw);
  if (!image) {
    return new NextResponse(null, {
      status: 204,
      headers: {
        "Cache-Control": "public, max-age=300, s-maxage=900",
      },
    });
  }

  return new NextResponse(image.body, {
    headers: {
      "Content-Type": image.contentType,
      "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}
