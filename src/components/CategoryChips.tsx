import Link from "next/link";
import { CATEGORIES } from "@/lib/categories";

export function CategoryChips({
  active,
}: {
  active?: string;
  region?: string;
}) {
  return (
    <div className="relative mb-3">
      <div className="scrollbar-none -mx-3 flex snap-x snap-mandatory gap-2 overflow-x-auto px-3 py-1 md:mx-0 md:snap-none md:px-0">
        {CATEGORIES.map((item) => (
          <Chip
            key={item.slug}
            href={`/category/${item.slug}`}
            label={item.label}
            current={active === item.slug}
          />
        ))}
      </div>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-[#0f0f0f] to-transparent md:hidden"
      />
    </div>
  );
}

function Chip({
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
      className={`inline-flex min-h-11 shrink-0 snap-start items-center rounded-lg px-3.5 py-2 text-sm font-medium ${
        current ? "btn-light" : "bg-[#272727] text-[#f1f1f1] hover:bg-[#3f3f3f]"
      }`}
    >
      {label}
    </Link>
  );
}
