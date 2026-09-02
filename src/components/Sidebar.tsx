import Link from "next/link";
import { CATEGORIES } from "@/lib/categories";
import { REGIONS } from "@/lib/regions";

const MAIN = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/latest", label: "Latest", icon: "latest" },
  { href: "/trending", label: "Trending", icon: "trend" },
  { href: "/search", label: "Search", icon: "search" },
];

function Icon({ name }: { name: string }) {
  if (name === "latest") {
    return (
      <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
        <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 11h5v-2h-4V6h-2v7z" />
      </svg>
    );
  }
  if (name === "trend") {
    return (
      <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
        <path d="M14 4h6v6h-2V7.4l-5.3 5.3-4-4L3 14.4 4.4 16l5.3-5.3 4 4L20 6.8V10h2V4h-8z" />
      </svg>
    );
  }
  if (name === "search") {
    return (
      <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
        <path d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79L20 21.5 21.5 20l-6-6zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
      <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z" />
    </svg>
  );
}

export function Sidebar({
  open,
  pathname,
  onClose,
}: {
  open: boolean;
  pathname: string;
  onClose?: () => void;
}) {
  return (
    <aside
      className={`${
        open ? "translate-x-0" : "-translate-x-full md:translate-x-0"
      } fixed top-[calc(3.5rem+env(safe-area-inset-top))] bottom-0 left-0 z-30 w-[min(18rem,85vw)] overflow-y-auto overscroll-contain border-r border-yn-line bg-yn-bg px-3 py-3 transition-transform duration-200 ease-out md:sticky md:top-14 md:block md:w-60 md:pb-8`}
    >
      <div className="mb-2 flex items-center justify-between md:hidden">
        <span className="px-3 text-sm font-semibold">Browse</span>
        <button
          type="button"
          aria-label="Close menu"
          onClick={onClose}
          className="grid h-11 w-11 place-items-center rounded-full hover:bg-yn-chip"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden>
            <path d="M18.3 5.71 12 12l6.3 6.29-1.41 1.42L10.59 13.4 4.29 19.7 2.88 18.3 9.17 12 2.88 5.71 4.29 4.29l6.3 6.3 6.3-6.3z" />
          </svg>
        </button>
      </div>

      <nav aria-label="Primary">
        {MAIN.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={onClose}
            className={`mb-0.5 flex min-h-11 items-center gap-4 rounded-xl px-3 py-3 text-sm ${
              pathname === item.href ? "bg-yn-chip font-medium" : "hover:bg-yn-chip"
            }`}
          >
            <Icon name={item.icon} />
            {item.label}
          </Link>
        ))}
      </nav>
      <hr className="my-3 border-yn-line" />
      <p className="px-3 pb-2 text-xs font-semibold tracking-wide text-yn-muted">DESKS</p>
      <nav aria-label="Regions">
        {REGIONS.map((region) => (
          <Link
            key={region.slug}
            href={`/region/${region.slug}`}
            onClick={onClose}
            className={`mb-0.5 block min-h-11 rounded-xl px-3 py-3 text-sm ${
              pathname === `/region/${region.slug}`
                ? "bg-yn-chip font-medium"
                : "hover:bg-yn-chip"
            }`}
          >
            {region.label}
          </Link>
        ))}
      </nav>
      <hr className="my-3 border-yn-line" />
      <p className="px-3 pb-2 text-xs font-semibold tracking-wide text-yn-muted">CHANNELS</p>
      <nav aria-label="Categories">
        {CATEGORIES.map((category) => (
          <Link
            key={category.slug}
            href={`/category/${category.slug}`}
            onClick={onClose}
            className={`mb-0.5 block min-h-11 rounded-xl px-3 py-3 text-sm capitalize ${
              pathname === `/category/${category.slug}`
                ? "bg-yn-chip font-medium"
                : "hover:bg-yn-chip"
            }`}
          >
            {category.label}
          </Link>
        ))}
      </nav>
      <hr className="my-3 border-yn-line" />
      <nav aria-label="Newsroom">
        {[
          ["/editorial-policy", "Editorial policy"],
          ["/about", "About"],
        ].map(([href, label]) => (
          <Link
            key={href}
            href={href}
            onClick={onClose}
            className="mb-0.5 block min-h-11 rounded-xl px-3 py-3 text-sm text-yn-muted hover:bg-yn-chip hover:text-yn-text"
          >
            {label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}
