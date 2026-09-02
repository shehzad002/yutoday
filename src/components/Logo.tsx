export function Logo({
  className = "",
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  return (
    <span className={`inline-flex min-w-0 items-center gap-1.5 ${className}`}>
      <span className="relative grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#ff0000]">
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-white" aria-hidden>
          <path d="M8 5.5v13l12-6.5-12-6.5z" />
        </svg>
      </span>
      <span
        className={`truncate font-black tracking-tight ${
          compact ? "text-base sm:text-xl" : "text-xl"
        }`}
      >
        YU<span className="text-[#ff0000]">TODAY</span>
      </span>
    </span>
  );
}
