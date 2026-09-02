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
      className="mt-8 flex flex-col items-center gap-3 border-t border-[#303030] pt-6 sm:mt-10 sm:pt-8"
    >
      {/* Mobile: simple prev / page / next */}
      <div className="flex w-full max-w-sm items-center justify-between gap-3 sm:hidden">
        <NavArrow
          href={pageHref(basePath, page - 1)}
          disabled={page <= 1}
          label="Previous page"
          direction="prev"
          large
        />
        <p className="text-sm font-medium text-[#aaa]">
          Page {page} of {totalPages}
        </p>
        <NavArrow
          href={pageHref(basePath, page + 1)}
          disabled={page >= totalPages}
          label="Next page"
          direction="next"
          large
        />
      </div>

      {/* Desktop / tablet: full page list */}
      <div className="hidden items-center gap-1 sm:flex">
        <NavArrow
          href={pageHref(basePath, page - 1)}
          disabled={page <= 1}
          label="Previous page"
          direction="prev"
        />

        {pages.map((item, index) =>
          item === "ellipsis" ? (
            <span
              key={`e-${index}`}
              className="grid h-10 w-10 place-items-center text-sm text-[#717171]"
              aria-hidden
            >
              …
            </span>
          ) : (
            <Link
              key={item}
              href={pageHref(basePath, item)}
              aria-label={`Page ${item}`}
              aria-current={item === page ? "page" : undefined}
              className={`grid h-10 min-w-10 place-items-center rounded-lg px-2 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/30 ${
                item === page
                  ? "bg-[#272727] text-white ring-1 ring-[#aaa]"
                  : "text-[#aaa] hover:bg-[#272727] hover:text-white"
              }`}
            >
              {item}
            </Link>
          ),
        )}

        <NavArrow
          href={pageHref(basePath, page + 1)}
          disabled={page >= totalPages}
          label="Next page"
          direction="next"
        />
      </div>

      <p className="hidden text-xs text-[#717171] sm:block">
        Page {page} of {totalPages}
      </p>
    </nav>
  );
}

function NavArrow({
  href,
  disabled,
  label,
  direction,
  large = false,
}: {
  href: string;
  disabled: boolean;
  label: string;
  direction: "prev" | "next";
  large?: boolean;
}) {
  const icon = direction === "prev" ? (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden>
      <path
        d="M15 6L9 12l6 6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden>
      <path
        d="M9 6l6 6-6 6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );

  const className = `grid place-items-center rounded-lg outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/30 ${
    large ? "h-11 w-11" : "h-10 w-10"
  }`;

  if (disabled) {
    return (
      <span className={`${className} text-[#3f3f3f]`} aria-disabled="true">
        {icon}
      </span>
    );
  }

  return (
    <Link
      href={href}
      aria-label={label}
      className={`${className} bg-[#272727] text-[#f1f1f1] hover:bg-[#3f3f3f] sm:bg-transparent sm:hover:bg-[#272727]`}
    >
      {icon}
    </Link>
  );
}
