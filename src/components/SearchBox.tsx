"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

type SuggestionResponse = {
  topics: string[];
  stories: { title: string; slug: string; category: string }[];
};

export function SearchBox({
  size = "header",
  autoFocus = false,
}: {
  size?: "header" | "page";
  autoFocus?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const listId = useId();
  const root = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [suggestions, setSuggestions] = useState<SuggestionResponse>({
    topics: [],
    stories: [],
  });

  useEffect(() => {
    if (pathname === "/search") {
      setQuery(searchParams.get("q") || "");
    }
  }, [pathname, searchParams]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setSuggestions({ topics: [], stories: [] });
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/suggest?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        const data = (await response.json()) as SuggestionResponse;
        setSuggestions({
          topics: data.topics || [],
          stories: data.stories || [],
        });
        setActive(-1);
      } catch {
        return;
      }
    }, 160);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query]);

  useEffect(() => {
    const onPointer = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
  }, []);

  const rows: { type: "topic" | "story"; label: string; href: string }[] = [
    ...suggestions.topics.map((topic) => ({
      type: "topic" as const,
      label: topic,
      href: `/search?q=${encodeURIComponent(topic)}`,
    })),
    ...suggestions.stories.map((story) => ({
      type: "story" as const,
      label: story.title,
      href: `/news/${story.slug}`,
    })),
  ];

  const go = (value: string) => {
    const next = value.trim();
    if (!next) return;
    setOpen(false);
    router.push(`/search?q=${encodeURIComponent(next)}`);
  };

  const inputClass =
    size === "header"
      ? "h-10 w-full rounded-l-full border border-[#303030] bg-[#121212] px-4 text-base outline-none focus:border-[#3ea6ff] md:text-sm"
      : "h-12 w-full rounded-l-full border border-[#303030] bg-[#121212] px-4 text-base outline-none focus:border-[#3ea6ff]";

  const buttonClass =
    size === "header"
      ? "h-10 shrink-0 rounded-r-full border border-l-0 border-[#303030] bg-[#222] px-5 hover:bg-[#2a2a2a]"
      : "h-12 shrink-0 rounded-r-full border border-l-0 border-[#303030] bg-[#222] px-5 text-sm font-semibold hover:bg-[#2a2a2a]";

  return (
    <div className="relative w-full min-w-0" ref={root}>
      <form
        className="flex w-full min-w-0"
        action="/search"
        autoComplete="off"
        onSubmit={(event) => {
          event.preventDefault();
          if (active >= 0 && rows[active]) {
            setOpen(false);
            router.push(rows[active].href);
            return;
          }
          go(query);
        }}
      >
        <label className="sr-only" htmlFor={`search-${listId}`}>
          Search news
        </label>
        <input
          id={`search-${listId}`}
          name="q"
          value={query}
          autoFocus={autoFocus}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => {
            if (!open || !rows.length) return;
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setActive((value) => (value + 1) % rows.length);
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActive((value) => (value <= 0 ? rows.length - 1 : value - 1));
            } else if (event.key === "Escape") {
              setOpen(false);
              setActive(-1);
            }
          }}
          placeholder="Search news"
          role="combobox"
          aria-expanded={open && rows.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          className={inputClass}
        />
        <button type="submit" className={buttonClass} aria-label="Search">
          {size === "header" ? (
            <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
              <path d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79L20 21.5 21.5 20l-6-6zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z" />
            </svg>
          ) : (
            "Search"
          )}
        </button>
      </form>

      {open && rows.length ? (
        <div
          id={listId}
          role="listbox"
          className="absolute top-[calc(100%+6px)] right-0 left-0 z-50 overflow-hidden rounded-xl border border-[#303030] bg-[#212121] shadow-[0_12px_40px_rgba(0,0,0,0.45)]"
        >
          {suggestions.topics.length ? (
            <div className="border-b border-[#303030] px-3 py-2 text-[11px] font-bold tracking-wide text-[#aaa]">
              TOPICS
            </div>
          ) : null}
          {suggestions.topics.map((topic, index) => {
            const rowIndex = index;
            return (
              <Link
                key={`t-${topic}`}
                href={`/search?q=${encodeURIComponent(topic)}`}
                role="option"
                aria-selected={active === rowIndex}
                className={`flex items-center gap-3 px-3 py-2.5 text-sm ${
                  active === rowIndex ? "bg-[#3f3f3f]" : "hover:bg-[#3f3f3f]"
                }`}
                onMouseEnter={() => setActive(rowIndex)}
                onClick={() => setOpen(false)}
              >
                <span className="text-[#aaa]">↗</span>
                <span>{topic}</span>
              </Link>
            );
          })}
          {suggestions.stories.length ? (
            <div className="border-b border-t border-[#303030] px-3 py-2 text-[11px] font-bold tracking-wide text-[#aaa]">
              STORIES
            </div>
          ) : null}
          {suggestions.stories.map((story, index) => {
            const rowIndex = suggestions.topics.length + index;
            return (
              <Link
                key={story.slug}
                href={`/news/${story.slug}`}
                role="option"
                aria-selected={active === rowIndex}
                className={`block px-3 py-2.5 ${
                  active === rowIndex ? "bg-[#3f3f3f]" : "hover:bg-[#3f3f3f]"
                }`}
                onMouseEnter={() => setActive(rowIndex)}
                onClick={() => setOpen(false)}
              >
                <span className="line-clamp-1 text-sm font-medium">{story.title}</span>
                <span className="mt-0.5 block text-xs capitalize text-[#aaa]">{story.category}</span>
              </Link>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
