import { cookies } from "next/headers";
import Link from "next/link";
import {
  adminSessionValid,
  adminUsernameFromSession,
  ADMIN_SESSION_COOKIE,
} from "@/lib/v2/admin-auth";
import { ChangePasswordForm } from "./change-password-form";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const session = (await cookies()).get(ADMIN_SESSION_COOKIE)?.value;
  if (!adminSessionValid(session)) {
    return (
      <main style={{ padding: 40, fontFamily: "system-ui" }}>
        <p>
          <Link href="/admin/login">Sign in</Link> to change your password.
        </p>
      </main>
    );
  }

  const username = adminUsernameFromSession(session) || "admin";

  return (
    <main style={{ padding: "32px 24px", maxWidth: 480, margin: "0 auto", fontFamily: "system-ui" }}>
      <p style={{ marginTop: 0 }}>
        <Link href="/admin/review">← Back to review queue</Link>
      </p>
      <h1 style={{ marginBottom: 4 }}>Account settings</h1>
      <p style={{ color: "#555", marginTop: 0 }}>Signed in as {username}</p>
      <h2 style={{ fontSize: 18, marginTop: 28 }}>Change password</h2>
      <ChangePasswordForm />
    </main>
  );
}
