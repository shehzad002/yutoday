"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { Header } from "./Header";
import { Sidebar } from "./Sidebar";

export function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#0f0f0f] text-[#f1f1f1]">
      <Header onMenu={() => setOpen((value) => !value)} />
      <div className="md:flex">
        <Sidebar open={open} pathname={pathname} />
        {open ? (
          <button
            type="button"
            aria-label="Close menu"
            className="fixed inset-0 z-20 bg-black/50 md:hidden"
            onClick={() => setOpen(false)}
          />
        ) : null}
        <div className="min-w-0 flex-1">
          <main className="px-3 pb-10 md:px-6">{children}</main>
          <footer className="flex flex-wrap gap-4 px-3 pb-10 text-xs text-[#aaa] md:px-6">
            <a href="/about">About</a>
            <a href="/editorial-policy">Editorial policy</a>
            <a href="/privacy">Privacy</a>
            <a href="/contact">Contact</a>
            <a href="/feed.xml">RSS</a>
            <a href="/sitemap.xml">Sitemap</a>
          </footer>
        </div>
      </div>
    </div>
  );
}
