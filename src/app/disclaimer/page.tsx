import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";
import { SITE_NAME, CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = staticPageMetadata({
  title: "Disclaimer",
  description: `Disclaimer for ${SITE_NAME}. Understand the limitations of our content.`,
  path: "/disclaimer",
});

export default function DisclaimerPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-6 py-8 text-[15px] leading-7">
      <h1 className="text-3xl font-bold sm:text-4xl">Disclaimer</h1>
      <p className="text-sm text-yn-muted">Last updated: September 3, 2026</p>

      <h2 className="!mt-8 text-xl font-bold">General information</h2>
      <p>
        The information provided on {SITE_NAME} is for general informational purposes only. All
        content is published in good faith and is based on publicly available news reports. We make
        no representations or warranties of any kind, express or implied, about the completeness,
        accuracy, reliability, or availability of the information.
      </p>

      <h2 className="!mt-8 text-xl font-bold">Not professional advice</h2>
      <p>
        Content on {SITE_NAME} should not be construed as professional advice of any kind —
        including but not limited to legal, financial, medical, or investment advice. You should
        always consult a qualified professional before taking action based on any content from this
        site.
      </p>

      <h2 className="!mt-8 text-xl font-bold">External links</h2>
      <p>
        {SITE_NAME} may contain links to external websites that are not operated by us. We have no
        control over the content and practices of these sites and cannot be held responsible for
        their content or privacy policies.
      </p>

      <h2 className="!mt-8 text-xl font-bold">Affiliate and advertising disclosure</h2>
      <p>
        {SITE_NAME} may display advertisements through third-party ad networks, including Google
        AdSense. These ads may use cookies and web beacons to collect information. We may earn
        revenue from these advertisements. This does not affect our editorial independence.
      </p>

      <h2 className="!mt-8 text-xl font-bold">Fair use</h2>
      <p>
        All articles published on {SITE_NAME} are original editorial briefings. Each story credits
        the originating outlet. We do not reproduce source articles. Any use of third-party names,
        trademarks, or imagery is for identification and commentary purposes under fair use.
      </p>

      <h2 className="!mt-8 text-xl font-bold">Limitation of liability</h2>
      <p>
        In no event shall {SITE_NAME} be liable for any loss or damage, including without
        limitation, indirect or consequential loss or damage, arising from the use of information on
        this website.
      </p>

      <h2 className="!mt-8 text-xl font-bold">Contact</h2>
      <p>
        If you have concerns about any content, please reach out at{" "}
        <a className="text-yn-link hover:underline" href={`mailto:${CONTACT_EMAIL}`}>
          {CONTACT_EMAIL}
        </a>
        .
      </p>
    </article>
  );
}
