import { NextRequest, NextResponse } from "next/server";
import { KEEP_MODE, KEEP_NEWS_SLUGS } from "@/lib/keep-slugs.generated";

/** Read at the edge, where keep-pages cannot be imported. */
function deskOpenDay(): string {
  return (process.env.V2_DESK_OPEN_AT || "2026-09-09T00:00:00.000Z").slice(0, 10);
}

export function middleware(request: NextRequest) {
  if (!KEEP_MODE) return NextResponse.next();

  const match = request.nextUrl.pathname.match(/^\/news\/([^/]+)\/?$/);
  if (!match) return NextResponse.next();

  const slug = decodeURIComponent(match[1]);
  if (KEEP_NEWS_SLUGS.has(slug)) return NextResponse.next();

  // Stories from the reopened desk carry their publication date, which is the
  // one thing about a brand new URL the edge can verify on its own.
  const published = slug.match(/-(20\d{2}-\d{2}-\d{2})$/)?.[1];
  if (published && published >= deskOpenDay()) return NextResponse.next();

  // Everything else is 404 here. Letting these through to the page instead
  // looked correct — an unknown slug has no article, so the route calls
  // notFound() — but the route is prerendered with ISR and served its cached
  // shell with a 200, turning every withdrawn URL into a soft 404 that Google
  // would happily keep indexing.
  return new NextResponse("Not Found", {
    status: 404,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "x-robots-tag": "noindex",
      "cache-control": "public, max-age=0, must-revalidate",
    },
  });
}

export const config = {
  matcher: ["/news/:slug*"],
};
