import { NextResponse } from "next/server";
import {
  adminSessionCookieOptions,
  ADMIN_SESSION_COOKIE,
  createSessionToken,
  verifyAdminLogin,
} from "@/lib/v2/admin-auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    username?: string;
    password?: string;
  };
  const username = (body.username || "").trim();
  const password = body.password || "";

  if (!username || !password) {
    return NextResponse.json({ error: "missing" }, { status: 400 });
  }

  const ok = await verifyAdminLogin(username, password);
  if (!ok) {
    return NextResponse.json({ error: "invalid" }, { status: 401 });
  }

  const token = createSessionToken(username);
  if (!token) {
    return NextResponse.json({ error: "misconfigured" }, { status: 503 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_SESSION_COOKIE, token, adminSessionCookieOptions());
  return response;
}

/** Old URL-key login is removed — credentials must not travel in query strings. */
export async function GET() {
  return NextResponse.json({ error: "use_post_login" }, { status: 410 });
}
