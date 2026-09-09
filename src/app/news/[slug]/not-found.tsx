import Link from "next/link";

export default function NewsNotFound() {
  return (
    <div className="py-16 text-center">
      <h1 className="text-3xl font-bold">This story is unavailable</h1>
      <p className="mt-3 text-yn-muted">
        This briefing may have moved. Try the latest desk instead.
      </p>
      <Link href="/latest" className="btn-light mt-6 inline-block rounded-full px-5 py-2 font-semibold">
        Latest news
      </Link>
    </div>
  );
}
