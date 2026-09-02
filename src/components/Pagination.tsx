import Link from "next/link";
import { pageHref, visiblePages } from "@/lib/pagination";

export function Pagination({
  page,
  totalPages,
  basePath,
}: {
  page: number;
  totalPages: number;
  basePath: string;
}) {
  if (totalPages <= 1) return null;

  const pages = visiblePages(page, totalPages);

  return (
    <nav
      aria-label="Pagination"
      className="mt-10 flex flex-wrap items-center justify-center gap-2 border-t border-[#303030] pt-8"
    >
      <PageLink
        href={pageHref(basePath, page - 1)}
        disabled={page <= 1}
        label="Previous"
      />
      {pages.map((item, index) =>
        item === "ellipsis" ? (
          <span key={`e-${index}`} className="px-2 text-sm text-[#777]">
            …
          </span>
        ) : (
          <Link
            key={item}
            href={pageHref(basePath, item)}
            aria-current={item === page ? "page" : undefined}
            className={`min-w-10 rounded-full px-3 py-2 text-center text-sm font-semibold ${
              item === page
                ? "bg-white text-black"
                : "bg-[#272727] text-[#f1f1f1] hover:bg-[#3f3f3f]"
            }`}
          >
            {item}
          </Link>
        ),
      )}
      <PageLink
        href={pageHref(basePath, page + 1)}
        disabled={page >= totalPages}
        label="Next"
      />
    </nav>
  );
}

function PageLink({
  href,
  disabled,
  label,
}: {
  href: string;
  disabled: boolean;
  label: string;
}) {
  if (disabled) {
    return (
      <span className="rounded-full px-4 py-2 text-sm font-semibold text-[#555]">{label}</span>
    );
  }
  return (
    <Link
      href={href}
      className="rounded-full bg-[#272727] px-4 py-2 text-sm font-semibold text-[#f1f1f1] hover:bg-[#3f3f3f]"
    >
      {label}
    </Link>
  );
}
