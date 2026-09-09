import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  adminSessionValid,
  adminUsernameFromSession,
  ADMIN_SESSION_COOKIE,
  changeAdminPassword,
} from "@/lib/v2/admin-auth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const session = (await cookies()).get(ADMIN_SESSION_COOKIE)?.value;
  if (!adminSessionValid(session)) {
    return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  }
  const username = adminUsernameFromSession(session);
  if (!username) return NextResponse.json({ error: "unauthorised" }, { status: 401 });

  const body = (await request.json()) as {
    currentPassword?: string;
    newPassword?: string;
  };
  const currentPassword = body.currentPassword || "";
  const newPassword = body.newPassword || "";
  if (!currentPassword || !newPassword) {
    return NextResponse.json({ error: "missing" }, { status: 400 });
  }

  const result = await changeAdminPassword(username, currentPassword, newPassword);
  if (!result.ok) {
    const status =
      result.error === "wrong_password" ? 401 : result.error === "too_short" ? 400 : 503;
    return NextResponse.json({ error: result.error }, { status });
  }
  return NextResponse.json({ ok: true });
}
