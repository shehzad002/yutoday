import type { Metadata } from "next";
import { staticPageMetadata } from "@/lib/seo";
import { SITE_NAME, SITE_DOMAIN, CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = staticPageMetadata({
  title: "Privacy Policy",
  description: `Privacy policy for ${SITE_NAME}. Learn how we collect, use, and protect your information.`,
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-6 py-8 text-[15px] leading-7">
      <h1 className="text-3xl font-bold sm:text-4xl">Privacy Policy</h1>
      <p className="text-sm text-yn-muted">Last updated: September 3, 2026</p>

      <p>
        {SITE_NAME} (&ldquo;we,&rdquo; &ldquo;us,&rdquo; or &ldquo;our&rdquo;) operates the
        website <strong>{SITE_DOMAIN}</strong>. This page explains what information we collect, how
        we use it, and the choices you have.
      </p>

      <h2 className="!mt-8 text-xl font-bold">1. Information we collect</h2>
      <p>
        <strong>Log data.</strong> When you visit {SITE_NAME}, our servers automatically record your
        IP address, browser type, referring URL, pages viewed, and the date and time of each
        request. This data is used solely for security, diagnostics, and aggregate analytics.
      </p>
      <p>
        <strong>Cookies and similar technologies.</strong> We use first-party cookies to remember
        your theme preference (light or dark mode). Third-party services listed below may set their
        own cookies.
      </p>
      <p>
        <strong>View counts.</strong> We store anonymous page-view counters per article. No
        personally identifiable information is attached to these counters.
      </p>

      <h2 className="!mt-8 text-xl font-bold">2. Third-party services</h2>
      <p>
        <strong>Google Analytics.</strong> We use Google Analytics to understand how visitors use the
        site. Google Analytics collects information such as how often you visit, which pages you
        view, and what other sites you visited before arriving. Google Analytics uses cookies. You
        can opt out by installing the{" "}
        <a
          className="text-yn-link hover:underline"
          href="https://tools.google.com/dlpage/gaoptout"
          target="_blank"
          rel="noopener noreferrer"
        >
          Google Analytics Opt-out Browser Add-on
        </a>
        .
      </p>
      <p>
        <strong>Google AdSense.</strong> We may display advertisements served by Google AdSense.
        Google and its advertising partners use cookies, including the DoubleClick cookie, to serve
        ads based on your prior visits to this site or other websites. You may opt out of
        personalized advertising by visiting{" "}
        <a
          className="text-yn-link hover:underline"
          href="https://www.google.com/settings/ads"
          target="_blank"
          rel="noopener noreferrer"
        >
          Google Ads Settings
        </a>{" "}
        or{" "}
        <a
          className="text-yn-link hover:underline"
          href="https://www.aboutads.info/choices/"
          target="_blank"
          rel="noopener noreferrer"
        >
          aboutads.info
        </a>
        .
      </p>
      <p>
        <strong>Vercel.</strong> The site is hosted on Vercel. Vercel may collect standard web
        server logs. See{" "}
        <a
          className="text-yn-link hover:underline"
          href="https://vercel.com/legal/privacy-policy"
          target="_blank"
          rel="noopener noreferrer"
        >
          Vercel&rsquo;s Privacy Policy
        </a>
        .
      </p>

      <h2 className="!mt-8 text-xl font-bold">3. How we use your information</h2>
      <ul className="list-disc space-y-2 pl-6">
        <li>To operate, maintain, and improve the website.</li>
        <li>To monitor site performance and diagnose technical issues.</li>
        <li>To understand visitor behavior through aggregate analytics.</li>
        <li>To display relevant advertisements.</li>
      </ul>

      <h2 className="!mt-8 text-xl font-bold">4. Data sharing</h2>
      <p>
        We do not sell your personal information. We may share anonymized aggregate data with
        analytics or advertising partners. We may disclose information if required by law or to
        protect the rights, property, or safety of {SITE_NAME}, its users, or the public.
      </p>

      <h2 className="!mt-8 text-xl font-bold">5. Data retention</h2>
      <p>
        Server logs are retained for up to 30 days. Analytics data is retained according to the
        policies of each third-party provider.
      </p>

      <h2 className="!mt-8 text-xl font-bold">6. Children&rsquo;s privacy</h2>
      <p>
        {SITE_NAME} is not directed to children under 13. We do not knowingly collect personal
        information from children. If you believe a child has provided us with personal data, please
        contact us at{" "}
        <a className="text-yn-link hover:underline" href={`mailto:${CONTACT_EMAIL}`}>
          {CONTACT_EMAIL}
        </a>
        .
      </p>

      <h2 className="!mt-8 text-xl font-bold">7. Your rights</h2>
      <p>
        Depending on your jurisdiction, you may have the right to access, correct, or delete your
        personal data. To exercise these rights, contact us at{" "}
        <a className="text-yn-link hover:underline" href={`mailto:${CONTACT_EMAIL}`}>
          {CONTACT_EMAIL}
        </a>
        .
      </p>

      <h2 className="!mt-8 text-xl font-bold">8. Changes to this policy</h2>
      <p>
        We may update this policy from time to time. Changes will be posted on this page with an
        updated &ldquo;Last updated&rdquo; date. Your continued use of the site after changes
        constitutes acceptance of the revised policy.
      </p>

      <h2 className="!mt-8 text-xl font-bold">9. Contact</h2>
      <p>
        If you have questions about this privacy policy, email{" "}
        <a className="text-yn-link hover:underline" href={`mailto:${CONTACT_EMAIL}`}>
          {CONTACT_EMAIL}
        </a>
        .
      </p>
    </article>
  );
}
