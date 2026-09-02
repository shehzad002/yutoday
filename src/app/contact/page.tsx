import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact the YuToday desk",
  description: "Send corrections, tips, or partnership notes to the YuToday editorial desk.",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <article className="mx-auto max-w-3xl py-8">
      <h1 className="text-4xl font-bold">Contact</h1>
      <p className="mt-4 leading-8 text-[#d0d0d0]">
        For corrections, sourcing questions, or takedown requests, email{" "}
        <a className="text-[#3ea6ff]" href="mailto:tips@yutoday.com">
          tips@yutoday.com
        </a>
        . Include the story URL and the change you want made.
      </p>
    </article>
  );
}
