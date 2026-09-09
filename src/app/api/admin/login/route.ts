import { NextResponse } from "next/server";
import { adminSessionValid } from "@/lib/v2/admin-auth";

export const dynamic = "force-dynamic";

/**
 * Signs a reviewer in by storing the admin secret in an http-only cookie, so
 * the review queue and its publish action can check it on every request. A
 * wrong key is refused here rather than left to fail later at the queue.
 */
export async function GET(request: Request) {
  const key = new URL(request.url).searchParams.get("key") || "";
  if (!adminSessionValid(key)) {
    return NextResponse.json({ error: "invalid key" }, { status: 401 });
  }

  const response = NextResponse.redirect(new URL("/admin/review", request.url));
  response.cookies.set("yt_admin", key, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  return response;
}
