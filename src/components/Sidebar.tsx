import Link from "next/link";
import { CATEGORIES } from "@/lib/categories";
import { REGIONS } from "@/lib/regions";

const MAIN = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/trending", label: "Trending", icon: "trend" },
];

function Icon({ name }: { name: string }) {
  if (name === "trend") {
    return (
      <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
        <path d="M14 4h6v6h-2V7.4l-5.3 5.3-4-4L3 14.4 4.4 16l5.3-5.3 4 4L20 6.8V10h2V4h-8z" />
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
}: {
  open: boolean;
  pathname: string;
}) {
  return (
    <aside
      className={`${
        open ? "translate-x-0" : "-translate-x-full md:translate-x-0"
      } fixed top-14 bottom-0 left-0 z-30 w-60 overflow-y-auto bg-[#0f0f0f] px-3 py-3 transition-transform md:sticky md:block`}
    >
      <nav aria-label="Primary">
        {MAIN.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`mb-0.5 flex items-center gap-4 rounded-xl px-3 py-2.5 text-sm ${
              pathname === item.href ? "bg-[#272727] font-medium" : "hover:bg-[#272727]"
            }`}
          >
            <Icon name={item.icon} />
            {item.label}
          </Link>
        ))}
      </nav>
      <hr className="my-3 border-[#3f3f3f]" />
      <p className="px-3 pb-2 text-xs font-semibold tracking-wide text-[#aaa]">DESKS</p>
      <nav aria-label="Regions">
        {REGIONS.map((region) => (
          <Link
            key={region.slug}
            href={`/region/${region.slug}`}
            className={`mb-0.5 block rounded-xl px-3 py-2 text-sm ${
              pathname === `/region/${region.slug}`
                ? "bg-[#272727] font-medium"
                : "hover:bg-[#272727]"
            }`}
          >
            {region.label}
          </Link>
        ))}
      </nav>
      <hr className="my-3 border-[#3f3f3f]" />
      <p className="px-3 pb-2 text-xs font-semibold tracking-wide text-[#aaa]">CHANNELS</p>
      <nav aria-label="Categories">
        {CATEGORIES.map((category) => (
          <Link
            key={category.slug}
            href={`/category/${category.slug}`}
            className={`mb-0.5 block rounded-xl px-3 py-2 text-sm capitalize ${
              pathname === `/category/${category.slug}`
                ? "bg-[#272727] font-medium"
                : "hover:bg-[#272727]"
            }`}
          >
            {category.label}
          </Link>
        ))}
      </nav>
      <hr className="my-3 border-[#3f3f3f]" />
      <nav aria-label="Newsroom">
        {[
          ["/editorial-policy", "Editorial policy"],
          ["/about", "About"],
        ].map(([href, label]) => (
          <Link
            key={href}
            href={href}
            className="mb-0.5 block rounded-xl px-3 py-2 text-sm text-[#aaa] hover:bg-[#272727] hover:text-white"
          >
            {label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}
