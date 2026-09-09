/** Business Insider–style wordmark: boxed mark + clean black type. */
export function Logo({
  className = "",
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  return (
    <span
      className={`inline-flex min-w-0 items-center gap-2 leading-none ${className}`}
      aria-label="YuToday"
    >
      <span
        className={`inline-flex shrink-0 items-center justify-center bg-black font-black tracking-tight text-white ${
          compact ? "h-7 w-7 text-[11px]" : "h-8 w-8 text-xs"
        }`}
        aria-hidden
      >
        YU
      </span>
      <span
        className={`truncate font-black uppercase tracking-[0.14em] text-black ${
          compact ? "text-[15px] sm:text-base" : "text-lg"
        }`}
      >
        Today
      </span>
    </span>
  );
}
