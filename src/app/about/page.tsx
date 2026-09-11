import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";
import { SITE_NAME, CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = staticPageMetadata({
  title: `About ${SITE_NAME}`,
  description: `${SITE_NAME} is an original-briefing newsroom covering world, politics, business, technology, sports, and more. Learn about our mission and editorial standards.`,
  path: "/about",
});

export default function AboutPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-6 py-8 text-[15px] leading-7">
      <h1 className="text-3xl font-bold sm:text-4xl">About {SITE_NAME}</h1>

      <p className="text-lg">
        {SITE_NAME} is a video-style newsroom that publishes original briefings on world affairs,
        politics, business, technology, science, health, sports, entertainment, and climate.
      </p>

      <h2 className="!mt-8 text-xl font-bold">Our mission</h2>
      <p>
        We believe everyone deserves fast, accurate news in one place. {SITE_NAME} gathers stories
        from hundreds of trusted publishers worldwide and writes a fresh briefing around the
        confirmed facts — so you get the story, not a copy of another article.
      </p>

      <h2 className="!mt-8 text-xl font-bold">How it works</h2>
      <ul className="list-disc space-y-2 pl-6">
        <li>
          <strong>Discovery:</strong> Our system monitors Google News, direct publisher RSS feeds,
          and the GDELT Project to find breaking stories as they emerge.
        </li>
        <li>
          <strong>Verification:</strong> Only confirmed, publicly reported facts make it into a
          briefing. If a detail is unverified, we say so.
        </li>
        <li>
          <strong>Attribution:</strong> Every story names the originating outlet and links out. We
          respect the original journalism.
        </li>
        <li>
          <strong>Updates:</strong> Briefings are refreshed when new facts appear. The visible
          timestamp always reflects the latest revision.
        </li>
      </ul>

      <h2 className="!mt-8 text-xl font-bold">Editorial standards</h2>
      <p>
        Staff may not invent quotes, vote totals, medical claims, or unnamed officials. Health and
        business stories are reporting, not advice — readers should consult a licensed professional
        before acting on any information. Read our full{" "}
        <a className="text-yn-link hover:underline" href="/editorial-policy">
          editorial policy
        </a>
        .
      </p>

      <h2 className="!mt-8 text-xl font-bold">Coverage</h2>
      <p>
        We cover the United States, Canada, United Kingdom, Europe, the Middle East, India, Japan, South
        Korea, Indonesia, Hong Kong, Australia, New Zealand, South Africa, Nigeria, Kenya, and more.
        Stories are organized by category and region so you can find what matters to you.
      </p>

      <h2 className="!mt-8 text-xl font-bold">Contact</h2>
      <p>
        Corrections, tips, and partnership inquiries go to{" "}
        <a className="text-yn-link hover:underline" href={`mailto:${CONTACT_EMAIL}`}>
          {CONTACT_EMAIL}
        </a>{" "}
        or the{" "}
        <a className="text-yn-link hover:underline" href="/contact">
          contact page
        </a>
        .
      </p>
    </article>
  );
}
