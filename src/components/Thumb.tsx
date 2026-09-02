"use client";

import { useState } from "react";
import { coverSrc } from "@/lib/cover";
import { clearThumbnail, mediaSrc } from "@/lib/media";
import { formatReadDuration } from "@/lib/utils";
import type { FeedArticle } from "@/lib/types";

export function Thumb({
  article,
  className = "",
  plainCover = false,
}: {
  article: FeedArticle;
  className?: string;
  large?: boolean;
  plainCover?: boolean;
}) {
  const fallback = coverSrc(article, { plain: plainCover });
  const remote = mediaSrc(clearThumbnail(article.thumbnail));
  const [showRemote, setShowRemote] = useState(false);

  return (
    <div className={`relative w-full overflow-hidden bg-yn-raised ${className}`}>
      <img
        src={fallback}
        alt={article.title}
        loading="lazy"
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover"
      />
      {remote ? (
        <img
          src={remote}
          alt={article.title}
          loading="lazy"
          decoding="async"
          className={`absolute inset-0 h-full w-full object-cover ${showRemote ? "opacity-100" : "opacity-0"}`}
          onLoad={() => setShowRemote(true)}
          onError={() => setShowRemote(false)}
        />
      ) : null}
      <span className="absolute right-2 bottom-2 rounded bg-black/80 px-1.5 py-0.5 text-[11px] font-semibold tracking-wide">
        {formatReadDuration(article.readTimeMinutes)}
      </span>
    </div>
  );
}
