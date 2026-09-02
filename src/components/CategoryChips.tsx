import Link from "next/link";
import { CATEGORIES } from "@/lib/categories";

export function CategoryChips({
  active,
}: {
  active?: string;
  region?: string;
}) {
  return (
    <div className="mb-2">
      <div className="scrollbar-none -mx-3 flex gap-2 overflow-x-auto px-3 py-1 md:mx-0 md:px-0">
        {CATEGORIES.map((item) => (
          <Chip
            key={item.slug}
            href={`/category/${item.slug}`}
            label={item.label}
            current={active === item.slug}
          />
        ))}
      </div>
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
      className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium ${
        current ? "btn-light" : "bg-[#272727] text-[#f1f1f1] hover:bg-[#3f3f3f]"
      }`}
    >
      {label}
    </Link>
  );
}
