import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { adminSessionValid, ADMIN_SESSION_COOKIE } from "@/lib/v2/admin-auth";
import { publishV2Article } from "@/lib/v2/publish";
import { readReadyDraft, settleReadyDraft } from "@/lib/v2/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!adminSessionValid((await cookies()).get(ADMIN_SESSION_COOKIE)?.value)) {
    return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  }

  const { clusterId, action } = (await request.json()) as {
    clusterId?: string;
    action?: "publish" | "reject";
  };
  if (!clusterId || (action !== "publish" && action !== "reject")) {
    return NextResponse.json({ error: "clusterId and action required" }, { status: 400 });
  }

  const draft = await readReadyDraft(clusterId);
  if (!draft) return NextResponse.json({ error: "draft not in queue" }, { status: 404 });

  if (action === "reject") {
    await settleReadyDraft(clusterId, "rejected", "rejected in review");
    return NextResponse.json({ published: false, reason: "rejected" });
  }

  const result = await publishV2Article(draft, { approvedBy: "review-queue" });
  if (result.published) await settleReadyDraft(clusterId, "published", result.reason);
  return NextResponse.json(result);
}
