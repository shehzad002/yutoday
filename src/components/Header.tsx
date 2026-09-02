"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Logo } from "./Logo";
import { RegionMenu } from "./RegionMenu";

export function Header({
  onMenu,
  menuOpen = false,
}: {
  onMenu: () => void;
  menuOpen?: boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  return (
    <header className="sticky top-0 z-40 border-b border-[#212121] bg-[#0f0f0f]/95 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="flex h-14 min-w-0 items-center gap-2 px-3 sm:gap-3 md:px-4">
        <button
          type="button"
          onClick={onMenu}
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-[#272727] md:hidden"
        >
          <svg viewBox="0 0 24 24" className="h-6 w-6 fill-current">
            <path d="M3 6h18v2H3V6zm0 5h18v2H3v-2zm0 5h18v2H3v-2z" />
          </svg>
        </button>

        <Link href="/" aria-label="YuToday home" className="min-w-0 shrink">
          <Logo compact />
        </Link>

        <form
          className="mx-auto hidden w-full min-w-0 max-w-xl md:flex"
          action="/search"
          autoComplete="off"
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
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="h-10 w-full rounded-l-full border border-[#303030] bg-[#121212] px-4 text-base outline-none focus:border-[#3ea6ff] md:text-sm"
          />
          <button
            type="submit"
            className="h-10 shrink-0 rounded-r-full border border-l-0 border-[#303030] bg-[#222] px-6 hover:bg-[#2a2a2a]"
            aria-label="Search"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
              <path d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79L20 21.5 21.5 20l-6-6zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z" />
            </svg>
          </button>
        </form>

        <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Link
            href="/search"
            aria-label="Search news"
            className="grid h-11 w-11 place-items-center rounded-full hover:bg-[#272727] md:hidden"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
              <path d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79L20 21.5 21.5 20l-6-6zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z" />
            </svg>
          </Link>
          <span className="hidden items-center gap-1.5 rounded-full bg-[#272727] px-3 py-1 text-xs font-bold tracking-wide text-white sm:inline-flex">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#ff0000]" />
            LIVE
          </span>
          <RegionMenu />
        </div>
      </div>
    </header>
  );
}
