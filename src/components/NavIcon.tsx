import type { ReactNode } from "react";

const ICONS: Record<string, ReactNode> = {
  home: (
    <>
      <path d="M4.2 10.8 12 4.4l7.8 6.4V19.6c0 .8-.6 1.4-1.4 1.4H5.6c-.8 0-1.4-.6-1.4-1.4z" />
      <path d="M9.4 21V14.8h5.2V21" />
    </>
  ),
  latest: (
    <>
      <circle cx="12" cy="12" r="8.1" />
      <path d="M12 7.8V12.4l3.2 1.9" />
    </>
  ),
  trend: (
    <>
      <path d="M4 16.2 9.2 11l3.4 3.4L20 7.2" />
      <path d="M14.2 7.2H20v5.8" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.4" />
      <path d="M15.8 15.8 20.2 20.2" />
    </>
  ),
};

export function NavIcon({
  name,
  active = false,
}: {
  name: string;
  active?: boolean;
}) {
  return (
    <span
      className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${
        active ? "bg-yn-text text-yn-bg" : "bg-yn-raised text-yn-text"
      }`}
      aria-hidden
    >
      <svg
        viewBox="0 0 24 24"
        className="h-[18px] w-[18px]"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {ICONS[name] || ICONS.home}
      </svg>
    </span>
  );
}
