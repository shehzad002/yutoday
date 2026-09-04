function Mark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <circle cx="16" cy="16" r="16" fill="#c8102e" />
      <circle cx="16" cy="16" r="13.2" fill="none" stroke="#fff" strokeWidth="1.4" />
      <path
        d="M10.2 9.2h3.3l2.5 7.4 2.5-7.4h3.3L17.4 22h-2.8L10.2 9.2z"
        fill="#fff"
      />
      <rect x="9.4" y="23.2" width="13.2" height="1.7" rx="0.8" fill="#f4d35e" />
    </svg>
  );
}

export function Logo({
  className = "",
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  return (
    <span className={`inline-flex min-w-0 items-center gap-1.5 ${className}`}>
      <Mark className="h-8 w-8 shrink-0" />
      <span
        className={`truncate font-black tracking-tight ${
          compact ? "text-base sm:text-xl" : "text-xl"
        }`}
      >
        YU<span className="text-[#c8102e]">TODAY</span>
      </span>
    </span>
  );
}
