/**
 * The desk's review queue.
 *
 * A reviewer cannot judge a story by reading it — well-written prose is exactly
 * how a wrong fact gets through. So each draft is shown next to the claims it
 * was built from, and each claim next to the sentence in each source that
 * supports it. The question to answer is whether the sources really say what
 * the claim says, not whether the article reads well.
 */
import { cookies } from "next/headers";
import Link from "next/link";
import { listReadyDrafts } from "@/lib/v2/store";
import { isProtectedKeeper } from "@/lib/keep-pages";
import { adminSessionValid, ADMIN_SESSION_COOKIE } from "@/lib/v2/admin-auth";
import { AdminLogoutButton } from "../logout-button";
import { ReviewActions } from "./review-actions";
import type { V2EventObject } from "@/lib/v2/event";
import type { AtomicFact } from "@/lib/v2/facts";

export const dynamic = "force-dynamic";

type CoreClaim = { claim: string; sources: string[]; evidence: string[] };

/** The multi-source CORE facts, paired with the sentence behind each one. */
function coreClaims(event: V2EventObject | undefined): CoreClaim[] {
  const facts = event?.atomicFacts || [];
  return facts
    .filter((fact: AtomicFact) => fact.role === "core" && (fact.sourceIds || []).length >= 2)
    .map((fact: AtomicFact) => ({
      claim: [fact.subject, fact.predicate, fact.object].filter(Boolean).join(" | "),
      sources: fact.sourceIds || [],
      evidence: (fact.provenance || []).map((p: { supportingText: string }) => p.supportingText).filter(Boolean),
    }));
}

export default async function ReviewQueue() {
  const authorised = adminSessionValid((await cookies()).get(ADMIN_SESSION_COOKIE)?.value);
  if (!authorised) {
    return (
      <main style={{ padding: 40, fontFamily: "system-ui" }}>
        <h1>Review queue</h1>
        <p>
          <Link href="/admin/login">Sign in</Link> to review drafts.
        </p>
      </main>
    );
  }

  const drafts = await listReadyDrafts();

  return (
    <main style={{ padding: "32px 24px", maxWidth: 940, margin: "0 auto", fontFamily: "system-ui" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
        <h1 style={{ marginBottom: 4 }}>Review queue</h1>
        <p style={{ margin: 0, fontSize: 14 }}>
          <Link href="/admin/settings">Settings</Link>
          {" · "}
          <AdminLogoutButton />
        </p>
      </div>
      <p style={{ color: "#555", marginTop: 0 }}>
        {drafts.length} {drafts.length === 1 ? "story" : "stories"} waiting. Check each claim against
        its evidence before publishing.
      </p>

      {!drafts.length && (
        <p>
          Nothing waiting. The desk on your Vultr server runs every two hours; when a story
          passes verification it appears here for you to approve or reject.
        </p>
      )}

      {drafts.map((draft) => {
        const claims = coreClaims(draft.event);
        return (
          <article
            key={draft.clusterId}
            style={{ border: "1px solid #ddd", borderRadius: 10, padding: 20, marginBottom: 28 }}
          >
            <h2 style={{ marginTop: 0 }}>{draft.title}</h2>
            <p style={{ color: "#666", fontSize: 14, marginTop: 0 }}>
              {draft.sources.map((s) => s.name).join(" · ")} — quality {draft.qualityScore} ·{" "}
              {draft.independentSourceCount ?? draft.sources.length} independent sources
              {isProtectedKeeper(draft.proposedSlug) && " · ⚠ slug collides with a keeper"}
            </p>

            <h3 style={{ fontSize: 15 }}>Verified claims and their evidence</h3>
            {!claims.length && (
              <p style={{ color: "#b00" }}>
                No multi-source CORE claims recorded — do not publish without checking why.
              </p>
            )}
            {claims.map((claim) => (
              <div key={claim.claim} style={{ marginBottom: 14 }}>
                <div style={{ fontWeight: 600 }}>{claim.claim}</div>
                {claim.evidence.map((line, index) => (
                  <blockquote
                    key={index}
                    style={{
                      margin: "4px 0 0 12px",
                      paddingLeft: 10,
                      borderLeft: "3px solid #ccc",
                      color: "#333",
                      fontSize: 14,
                    }}
                  >
                    {line}
                    <div style={{ color: "#888", fontSize: 12 }}>{claim.sources[index]}</div>
                  </blockquote>
                ))}
              </div>
            ))}

            <h3 style={{ fontSize: 15 }}>The article as it would publish</h3>
            <p style={{ fontStyle: "italic" }}>{draft.lead}</p>
            {draft.sections.map((section) => (
              <section key={section.heading}>
                <h4 style={{ marginBottom: 4 }}>{section.heading}</h4>
                <p style={{ marginTop: 0, whiteSpace: "pre-wrap" }}>{section.body}</p>
              </section>
            ))}

            <ReviewActions clusterId={draft.clusterId} slug={draft.proposedSlug} />
          </article>
        );
      })}
    </main>
  );
}
