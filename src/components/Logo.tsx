export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <span className="relative grid h-8 w-8 place-items-center rounded-lg bg-[#ff0000]">
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-white" aria-hidden>
          <path d="M8 5.5v13l12-6.5-12-6.5z" />
        </svg>
      </span>
      <span className="text-xl font-black tracking-tight">
        YU<span className="text-[#ff0000]">TODAY</span>
      </span>
    </span>
  );
}
