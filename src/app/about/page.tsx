import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About YuToday",
  description: "YuToday is a video-style newsroom covering world, politics, business, technology, sports, and more.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <article className="mx-auto max-w-3xl py-8">
      <h1 className="text-4xl font-bold">About YuToday</h1>
      <p className="mt-4 text-lg leading-8 text-[#d0d0d0]">
        YuToday is a video-style newsroom. We publish original briefings on world affairs,
        politics, business, technology, science, health, sports, entertainment, and climate.
      </p>
      <h2 className="mt-8 text-2xl font-bold">The newsroom</h2>
      <p className="mt-3 leading-8 text-[#d0d0d0]">
        Every story names the originating outlet and links out. We write a fresh briefing around
        the confirmed facts so readers get the story in one place, not a copy of another article.
      </p>
      <h2 className="mt-8 text-2xl font-bold">Contact</h2>
      <p className="mt-3 leading-8 text-[#d0d0d0]">
        Corrections and tips go to the <a className="text-[#3ea6ff]" href="/contact">contact page</a>.
      </p>
    </article>
  );
}
