import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { adminSessionValid, ADMIN_SESSION_COOKIE } from "@/lib/v2/admin-auth";

export const dynamic = "force-dynamic";

export default async function AdminEntry() {
  if (adminSessionValid((await cookies()).get(ADMIN_SESSION_COOKIE)?.value)) {
    redirect("/admin/review");
  }
  redirect("/admin/login");
}
