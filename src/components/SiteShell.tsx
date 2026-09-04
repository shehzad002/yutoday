"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Header } from "./Header";
import { RouteProgress } from "./RouteProgress";
import { Sidebar } from "./Sidebar";

function useIsMobileNav() {
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    const sync = () => setMobile(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  return mobile;
}

export function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isMobileNav = useIsMobileNav();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isMobileNav) setOpen(false);
  }, [isMobileNav]);

  useEffect(() => {
    if (!open || !isMobileNav) return;
    const previousBody = document.body.style.overflow;
    const previousHtml = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousBody;
      document.documentElement.style.overflow = previousHtml;
    };
  }, [open, isMobileNav]);

  return (
    <div className="min-h-screen overflow-x-clip bg-yn-bg text-yn-text">
      <RouteProgress />
      <Header
        menuOpen={open}
        onMenu={() => {
          if (!isMobileNav) return;
          setOpen((value) => !value);
        }}
      />
      <div className="md:flex">
        <Sidebar open={open} pathname={pathname} onClose={() => setOpen(false)} />
        {open && isMobileNav ? (
          <button
            type="button"
            aria-label="Close menu"
            className="fixed inset-0 z-20 bg-yn-overlay md:hidden"
            onClick={() => setOpen(false)}
          />
        ) : null}
        <div className="min-w-0 flex-1">
          <main className="px-3 pb-8 md:px-6 md:pb-10">{children}</main>
          <footer className="flex flex-wrap gap-x-4 gap-y-3 border-t border-yn-line px-3 pt-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] text-xs text-yn-muted md:px-6">
            <a href="/latest" className="inline-flex min-h-10 items-center hover:text-yn-text">
              Latest
            </a>
            <a href="/trending" className="inline-flex min-h-10 items-center hover:text-yn-text">
              Trending
            </a>
            <a href="/about" className="inline-flex min-h-10 items-center hover:text-yn-text">
              About
            </a>
            <a href="/editorial-policy" className="inline-flex min-h-10 items-center hover:text-yn-text">
              Editorial policy
            </a>
            <a href="/privacy" className="inline-flex min-h-10 items-center hover:text-yn-text">
              Privacy
            </a>
            <a href="/terms" className="inline-flex min-h-10 items-center hover:text-yn-text">
              Terms
            </a>
            <a href="/disclaimer" className="inline-flex min-h-10 items-center hover:text-yn-text">
              Disclaimer
            </a>
            <a href="/contact" className="inline-flex min-h-10 items-center hover:text-yn-text">
              Contact
            </a>
            <a href="/feed.xml" className="inline-flex min-h-10 items-center hover:text-yn-text">
              RSS
            </a>
            <a href="/sitemap.xml" className="inline-flex min-h-10 items-center hover:text-yn-text">
              Sitemap
            </a>
          </footer>
        </div>
      </div>
    </div>
  );
}
