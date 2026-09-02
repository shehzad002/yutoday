import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Story not found",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <div className="py-16 text-center">
      <h1 className="text-3xl font-bold">This story is unavailable</h1>
      <p className="mt-3 text-yn-muted">The briefing may have moved or never published.</p>
      <Link href="/" className="btn-light mt-6 inline-block rounded-full px-5 py-2 font-semibold">
        Back to home
      </Link>
    </div>
  );
}
