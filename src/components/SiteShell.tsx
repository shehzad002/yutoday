"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Header } from "./Header";
import { Sidebar } from "./Sidebar";

export function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const previousBody = document.body.style.overflow;
    const previousHtml = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousBody;
      document.documentElement.style.overflow = previousHtml;
    };
  }, [open]);

  return (
    <div className="min-h-screen overflow-x-clip bg-[#0f0f0f] text-[#f1f1f1]">
      <Header menuOpen={open} onMenu={() => setOpen((value) => !value)} />
      <div className="md:flex">
        <Sidebar open={open} pathname={pathname} onClose={() => setOpen(false)} />
        {open ? (
          <button
            type="button"
            aria-label="Close menu"
            className="fixed inset-0 z-20 bg-black/50 md:hidden"
            onClick={() => setOpen(false)}
          />
        ) : null}
        <div className="min-w-0 flex-1">
          <main className="px-3 pb-8 md:px-6 md:pb-10">{children}</main>
          <footer className="flex flex-wrap gap-x-4 gap-y-3 px-3 pb-[max(2.5rem,env(safe-area-inset-bottom))] text-xs text-[#aaa] md:px-6">
            <a href="/latest" className="inline-flex min-h-10 items-center">
              Latest
            </a>
            <a href="/trending" className="inline-flex min-h-10 items-center">
              Trending
            </a>
            <a href="/about" className="inline-flex min-h-10 items-center">
              About
            </a>
            <a href="/editorial-policy" className="inline-flex min-h-10 items-center">
              Editorial policy
            </a>
            <a href="/privacy" className="inline-flex min-h-10 items-center">
              Privacy
            </a>
            <a href="/contact" className="inline-flex min-h-10 items-center">
              Contact
            </a>
            <a href="/feed.xml" className="inline-flex min-h-10 items-center">
              RSS
            </a>
            <a href="/sitemap.xml" className="inline-flex min-h-10 items-center">
              Sitemap
            </a>
          </footer>
        </div>
      </div>
    </div>
  );
}
