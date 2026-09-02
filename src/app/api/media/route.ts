import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("u") || "";
  let target: URL;
  try {
    target = new URL(raw);
  } catch {
    return new NextResponse("Bad image url", { status: 400 });
  }
  if (target.protocol !== "https:" && target.protocol !== "http:") {
    return new NextResponse("Bad image url", { status: 400 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      headers: {
        Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
      },
      cache: "force-cache",
    });
  } catch {
    return new NextResponse("Image unavailable", { status: 502 });
  }

  if (!upstream.ok) {
    return new NextResponse("Image unavailable", { status: 502 });
  }

  const type = (upstream.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  const body = await upstream.arrayBuffer();
  const isImage =
    type.startsWith("image/") || type === "application/octet-stream" || type === "";
  if (!isImage || body.byteLength < 80) {
    return new NextResponse("Image unavailable", { status: 502 });
  }

  return new NextResponse(body, {
    headers: {
      "Content-Type": type || "image/jpeg",
      "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}
