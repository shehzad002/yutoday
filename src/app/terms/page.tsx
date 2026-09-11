import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";
import { SITE_NAME, SITE_DOMAIN, CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = staticPageMetadata({
  title: "Terms of Service",
  description: `Terms of service for ${SITE_NAME}. Read before using the site.`,
  path: "/terms",
});

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-6 py-8 text-[15px] leading-7">
      <h1 className="text-3xl font-bold sm:text-4xl">Terms of Service</h1>
      <p className="text-sm text-yn-muted">Effective: September 3, 2026</p>

      <p>
        By accessing or using <strong>{SITE_DOMAIN}</strong> (the &ldquo;Site&rdquo;), you agree to
        these Terms of Service. If you do not agree, do not use the Site.
      </p>

      <h2 className="!mt-8 text-xl font-bold">1. Use of the Site</h2>
      <p>
        The Site provides news briefings for informational purposes only. You may browse the Site
        for personal, non-commercial use. You may not scrape, republish, or redistribute our
        content without written permission.
      </p>

      <h2 className="!mt-8 text-xl font-bold">2. Intellectual property</h2>
      <p>
        All original content on {SITE_NAME}, including text, graphics, logos, and design, is owned
        by {SITE_NAME} or its licensors and is protected by copyright and other intellectual
        property laws. Third-party trademarks and content referenced in articles belong to their
        respective owners.
      </p>

      <h2 className="!mt-8 text-xl font-bold">3. Accuracy and disclaimers</h2>
      <p>
        We strive for accuracy but do not guarantee that all information is complete, current, or
        error-free. News briefings are editorial summaries, not the original reporting. Always refer
        to the credited source for the full story. The Site is provided &ldquo;as is&rdquo; without
        warranties of any kind, express or implied.
      </p>

      <h2 className="!mt-8 text-xl font-bold">4. Not professional advice</h2>
      <p>
        Nothing on the Site constitutes legal, financial, medical, or other professional advice.
        Consult a qualified professional before making decisions based on content found here.
      </p>

      <h2 className="!mt-8 text-xl font-bold">5. Third-party links</h2>
      <p>
        The Site may contain links to third-party websites. We do not control and are not
        responsible for the content, privacy practices, or availability of external sites.
      </p>

      <h2 className="!mt-8 text-xl font-bold">6. Limitation of liability</h2>
      <p>
        To the fullest extent permitted by law, {SITE_NAME} shall not be liable for any direct,
        indirect, incidental, consequential, or punitive damages arising from your use of the Site
        or reliance on its content.
      </p>

      <h2 className="!mt-8 text-xl font-bold">7. Modifications</h2>
      <p>
        We may update these Terms at any time. Changes take effect when posted. Continued use of the
        Site after changes constitutes acceptance.
      </p>

      <h2 className="!mt-8 text-xl font-bold">8. Governing law</h2>
      <p>
        These Terms are governed by the laws applicable to online publications in your jurisdiction.
        Any disputes shall be resolved through good-faith negotiation or, if necessary, binding
        arbitration.
      </p>

      <h2 className="!mt-8 text-xl font-bold">9. Contact</h2>
      <p>
        Questions about these Terms? Email{" "}
        <a className="text-yn-link hover:underline" href={`mailto:${CONTACT_EMAIL}`}>
          {CONTACT_EMAIL}
        </a>
        .
      </p>
    </article>
  );
}
