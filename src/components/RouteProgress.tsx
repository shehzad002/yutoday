"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

function RouteProgressInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [active, setActive] = useState(false);
  const query = searchParams?.toString() || "";

  useEffect(() => {
    setActive(false);
  }, [pathname, query]);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey
      ) {
        return;
      }
      const link = (event.target as HTMLElement | null)?.closest("a");
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      const href = link.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("http")) {
        return;
      }
      try {
        const url = new URL(href, window.location.origin);
        const next = `${url.pathname}${url.search}`;
        const here = `${window.location.pathname}${window.location.search}`;
        if (next === here) return;
      } catch {
        return;
      }
      setActive(true);
      window.setTimeout(() => setActive(false), 8_000);
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  if (!active) return null;

  return (
    <div
      className="yn-route-progress"
      role="progressbar"
      aria-label="Loading page"
      aria-busy="true"
    />
  );
}

export function RouteProgress() {
  return (
    <Suspense fallback={null}>
      <RouteProgressInner />
    </Suspense>
  );
}
