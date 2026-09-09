import { NextRequest, NextResponse } from "next/server";
import { KEEP_MODE, KEEP_NEWS_SLUGS } from "@/lib/keep-slugs.generated";

export function middleware(request: NextRequest) {
  if (!KEEP_MODE) return NextResponse.next();

  const match = request.nextUrl.pathname.match(/^\/news\/([^/]+)\/?$/);
  if (!match) return NextResponse.next();

  const slug = decodeURIComponent(match[1]);
  if (KEEP_NEWS_SLUGS.has(slug)) return NextResponse.next();

  // Anything else is decided by the catalogue, which the edge cannot read: a
  // story published since the desk reopened renders, and a withdrawn page from
  // the old desk resolves to nothing and returns the same hard 404 as before.
  return NextResponse.next();
}

export const config = {
  matcher: ["/news/:slug*"],
};
