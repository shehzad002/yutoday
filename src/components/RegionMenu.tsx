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
  const label = current?.label || "All";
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
        className="inline-flex h-11 max-w-[4.75rem] items-center gap-1 rounded-full bg-[#272727] px-3 text-xs font-bold tracking-wide hover:bg-[#3f3f3f] sm:max-w-[9.5rem] md:max-w-none"
      >
        <span className="truncate sm:hidden">{shortLabel}</span>
        <span className="hidden truncate sm:inline">{label}</span>
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden>
          <path d="M7 10l5 5 5-5H7z" />
        </svg>
      </button>
      {open ? (
        <div
          role="listbox"
          aria-label="Regions"
          className="absolute right-0 z-50 mt-2 max-h-[70vh] w-[min(13rem,calc(100vw-1.5rem))] overflow-y-auto rounded-xl bg-[#212121] p-2 shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
        >
          <MenuLink href="/" label="All" current={!current} />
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
        current ? "btn-light" : "text-[#f1f1f1] hover:bg-[#3f3f3f]"
      }`}
    >
      {label}
    </Link>
  );
}
