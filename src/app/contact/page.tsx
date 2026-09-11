import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";
import { SITE_NAME, CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = staticPageMetadata({
  title: `Contact ${SITE_NAME}`,
  description: `Send corrections, tips, or partnership notes to the ${SITE_NAME} editorial desk.`,
  path: "/contact",
});

export default function ContactPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-6 py-8 text-[15px] leading-7">
      <h1 className="text-3xl font-bold sm:text-4xl">Contact Us</h1>

      <p>
        We appreciate hearing from readers. Whether you have a correction, a news tip, or a general
        question, here&rsquo;s how to reach the {SITE_NAME} desk.
      </p>

      <h2 className="!mt-8 text-xl font-bold">Email</h2>
      <p>
        For corrections, sourcing questions, takedown requests, or partnership inquiries, email{" "}
        <a className="text-yn-link hover:underline" href={`mailto:${CONTACT_EMAIL}`}>
          {CONTACT_EMAIL}
        </a>
        . Please include the story URL and a clear description of the issue.
      </p>

      <h2 className="!mt-8 text-xl font-bold">Response time</h2>
      <p>
        We aim to respond within 48 hours. Correction requests are prioritized and may result in an
        immediate update to the relevant briefing.
      </p>

      <h2 className="!mt-8 text-xl font-bold">Advertising</h2>
      <p>
        For advertising and sponsorship inquiries, please reach out at{" "}
        <a className="text-yn-link hover:underline" href={`mailto:${CONTACT_EMAIL}`}>
          {CONTACT_EMAIL}
        </a>{" "}
        with &ldquo;Advertising&rdquo; in the subject line.
      </p>
    </article>
  );
}
