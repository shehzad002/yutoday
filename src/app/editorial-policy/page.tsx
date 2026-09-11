import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";

export const metadata: Metadata = staticPageMetadata({
  title: "Editorial policy",
  description: "How YuToday sources stories, attributes originals, and handles corrections.",
  path: "/editorial-policy",
});

export default function EditorialPolicyPage() {
  return (
    <article className="mx-auto max-w-3xl py-8">
      <h1 className="text-4xl font-bold">Editorial policy</h1>
      <h2 className="mt-8 text-2xl font-bold">Sourcing</h2>
      <p className="mt-3 leading-8 text-yn-muted">
        Stories start from publicly reported headlines, publisher names, timestamps, and summaries.
        We do not copy the source article. The originating outlet is credited on every briefing.
      </p>
      <h2 className="mt-8 text-2xl font-bold">Standards</h2>
      <p className="mt-3 leading-8 text-yn-muted">
        Staff may not invent quotes, vote totals, medical claims, or unnamed officials. If a fact
        is missing, the briefing says it is unconfirmed.
      </p>
      <h2 className="mt-8 text-2xl font-bold">Corrections</h2>
      <p className="mt-3 leading-8 text-yn-muted">
        If a briefing is wrong, email the desk from the contact page. Updates change the visible
        timestamp and the story’s modified date.
      </p>
      <h2 className="mt-8 text-2xl font-bold">Health and finance</h2>
      <p className="mt-3 leading-8 text-yn-muted">
        Health and business stories are reporting, not advice. Readers should consult a licensed
        professional before acting on medical or financial information.
      </p>
    </article>
  );
}
