"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { REGIONS } from "@/lib/regions";

const SHORT: Record<string, string> = {
  "united-states": "US",
  canada: "CA",
  "united-kingdom": "UK",
  europe: "EU",
  "middle-east": "ME",
  asia: "Asia",
  australia: "AU",
  africa: "AF",
};

export function RegionMenu() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const current = REGIONS.find((region) => pathname === `/region/${region.slug}`);
  const label = current?.label || "All regions";
  const shortLabel = current ? SHORT[current.slug] || label : "All";

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onPointer = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div className="relative" ref={root}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Region: ${label}`}
        onClick={() => setOpen((value) => !value)}
        className={`inline-flex h-8 max-w-[6.5rem] items-center gap-1 rounded-md px-2 text-[13px] font-medium text-yn-text transition-colors hover:bg-yn-hover sm:max-w-[10rem] ${
          open ? "bg-yn-hover" : ""
        }`}
      >
        <span className="truncate sm:hidden">{shortLabel}</span>
        <span className="hidden truncate sm:inline">{current?.label || "Worldwide"}</span>
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 fill-current text-yn-muted" aria-hidden>
          <path d="M7 10l5 5 5-5H7z" />
        </svg>
      </button>
      {open ? (
        <div
          role="listbox"
          aria-label="Regions"
          className="yn-shadow absolute right-0 z-50 mt-2 max-h-[70vh] w-[min(14rem,calc(100vw-1.5rem))] overflow-y-auto rounded-xl border border-yn-line bg-yn-panel p-1.5"
        >
          <p className="px-2.5 pb-1.5 pt-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-yn-muted">
            Region
          </p>
          <MenuLink href="/" label="Worldwide" current={!current} />
          {REGIONS.map((region) => (
            <MenuLink
              key={region.slug}
              href={`/region/${region.slug}`}
              label={region.label}
              current={current?.slug === region.slug}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function MenuLink({
  href,
  label,
  current,
}: {
  href: string;
  label: string;
  current: boolean;
}) {
  return (
    <Link
      href={href}
      role="option"
      aria-selected={current}
      className={`mb-0.5 flex min-h-10 items-center justify-between gap-3 rounded-lg px-2.5 text-[13px] last:mb-0 ${
        current
          ? "bg-yn-soft font-semibold text-yn-text"
          : "font-medium text-yn-text hover:bg-yn-hover"
      }`}
    >
      <span>{label}</span>
      {current ? (
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 fill-current text-yn-muted" aria-hidden>
          <path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2z" />
        </svg>
      ) : null}
    </Link>
  );
}
