/**
 * Entry point for the desk. Signing in happens in a route handler, which is
 * where this version of Next allows a cookie to be written.
 */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { adminSessionValid } from "@/lib/v2/admin-auth";

export const dynamic = "force-dynamic";

export default async function AdminEntry() {
  if (adminSessionValid((await cookies()).get("yt_admin")?.value)) redirect("/admin/review");

  return (
    <main style={{ padding: 40, fontFamily: "system-ui" }}>
      <h1>YuToday desk</h1>
      <p>
        Sign in at <code>/api/admin/login?key=YOUR_ADMIN_SECRET</code>
      </p>
    </main>
  );
}
