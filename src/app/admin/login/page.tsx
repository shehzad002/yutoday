import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { adminSessionValid, ADMIN_SESSION_COOKIE } from "@/lib/v2/admin-auth";
import { AdminLoginForm } from "./login-form";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  if (adminSessionValid((await cookies()).get(ADMIN_SESSION_COOKIE)?.value)) {
    redirect("/admin/review");
  }

  return (
    <main
      style={{
        minHeight: "70vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        fontFamily: "system-ui",
      }}
    >
      <div style={{ width: "100%", maxWidth: 380 }}>
        <h1 style={{ marginBottom: 4 }}>YuToday desk</h1>
        <p style={{ color: "#555", marginTop: 0, marginBottom: 24 }}>
          Sign in to review and publish stories.
        </p>
        <AdminLoginForm />
      </div>
    </main>
  );
}
