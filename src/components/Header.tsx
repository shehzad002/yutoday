"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Logo } from "./Logo";
import { RegionMenu } from "./RegionMenu";

export function Header({ onMenu }: { onMenu: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  return (
    <header className="sticky top-0 z-40 flex h-14 items-center gap-3 bg-[#0f0f0f]/95 px-3 backdrop-blur md:px-4">
      <button
        type="button"
        onClick={onMenu}
        aria-label="Open menu"
        className="grid h-10 w-10 place-items-center rounded-full hover:bg-[#272727]"
      >
        <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current">
          <path d="M3 6h18v2H3V6zm0 5h18v2H3v-2zm0 5h18v2H3v-2z" />
        </svg>
      </button>
      <Link href="/" aria-label="YuToday home">
        <Logo />
      </Link>
      <form
        className="mx-auto hidden w-full max-w-xl md:flex"
        action="/search"
        onSubmit={(event) => {
          event.preventDefault();
          if (query.trim()) router.push(`/search?q=${encodeURIComponent(query.trim())}`);
        }}
      >
        <label className="sr-only" htmlFor="news-search">
          Search news
        </label>
        <input
          id="news-search"
          name="q"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search news"
          className="h-10 w-full rounded-l-full border border-[#303030] bg-[#121212] px-4 text-sm outline-none focus:border-[#3ea6ff]"
        />
        <button
          type="submit"
          className="h-10 rounded-r-full border border-l-0 border-[#303030] bg-[#222] px-6 hover:bg-[#2a2a2a]"
          aria-label="Search"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
            <path d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79L20 21.5 21.5 20l-6-6zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z" />
          </svg>
        </button>
      </form>
      <div className="ml-auto flex items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#272727] px-3 py-1 text-xs font-bold tracking-wide text-white">
          <span className="h-2 w-2 animate-pulse rounded-full bg-[#ff0000]" />
          LIVE
        </span>
        <RegionMenu />
      </div>
    </header>
  );
}
