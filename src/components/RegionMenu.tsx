"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { REGIONS } from "@/lib/regions";

const SHORT: Record<string, string> = {
  "united-states": "US",
  canada: "CA",
  europe: "EU",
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
        className="inline-flex h-10 max-w-[5.5rem] items-center gap-1.5 rounded-full border border-yn-line bg-yn-chip px-3 text-xs font-semibold tracking-wide text-yn-text transition-colors hover:bg-yn-hover sm:max-w-[11rem] md:max-w-none"
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 fill-current opacity-70" aria-hidden>
          <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm6.9 9h-3.2a15.5 15.5 0 0 0-1.3-5.4A8 8 0 0 1 18.9 11zM12 4c.9 0 2.4 2.1 3.1 6H8.9C9.6 6.1 11.1 4 12 4zM5.1 13h3.2a15.5 15.5 0 0 0 1.3 5.4A8 8 0 0 1 5.1 13zm3.2-2H5.1a8 8 0 0 1 4.5-5.4A15.5 15.5 0 0 0 8.3 11zm2.6 0h3.8c-.4 2.2-1.3 4.3-1.9 5.4-.6-1.1-1.5-3.2-1.9-5.4zm3.8 2h-3.8c.4 2.2 1.3 4.3 1.9 5.4.6-1.1 1.5-3.2 1.9-5.4zm.8 5.4a15.5 15.5 0 0 0 1.3-5.4h3.2a8 8 0 0 1-4.5 5.4z" />
        </svg>
        <span className="truncate sm:hidden">{shortLabel}</span>
        <span className="hidden truncate sm:inline">{current?.label || "All"}</span>
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 fill-current opacity-70" aria-hidden>
          <path d="M7 10l5 5 5-5H7z" />
        </svg>
      </button>
      {open ? (
        <div
          role="listbox"
          aria-label="Regions"
          className="yn-shadow absolute right-0 z-50 mt-2 max-h-[70vh] w-[min(14rem,calc(100vw-1.5rem))] overflow-y-auto rounded-xl border border-yn-line bg-yn-panel p-2"
        >
          <p className="px-3 py-2 text-[11px] font-bold tracking-wide text-yn-muted">
            FILTER BY REGION
          </p>
          <MenuLink href="/" label="All regions" current={!current} />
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
      className={`mb-1 flex min-h-11 items-center rounded-lg px-3 py-2.5 text-sm font-medium last:mb-0 ${
        current ? "btn-light" : "text-yn-text hover:bg-yn-hover"
      }`}
    >
      {label}
    </Link>
  );
}
