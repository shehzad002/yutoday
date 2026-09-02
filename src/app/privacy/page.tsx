import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How YuToday handles logs, cookies, and viewer counts.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-3xl py-8">
      <h1 className="text-4xl font-bold">Privacy</h1>
      <p className="mt-4 leading-8 text-[#d0d0d0]">
        YuToday stores view counts for stories. We do not sell personal data. Server logs may
        include IP addresses for security and uptime. Search queries stay on this site.
      </p>
    </article>
  );
}
