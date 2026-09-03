"use client";

import { useState } from "react";
import { coverSrc } from "@/lib/cover";
import { clearThumbnail, mediaSrc } from "@/lib/media";
import { formatCompactTimeAgo, formatReadDuration, postedAt } from "@/lib/utils";
import type { FeedArticle } from "@/lib/types";

function isUsablePhoto(image: HTMLImageElement) {
  if (image.naturalWidth < 280 || image.naturalHeight < 160) return false;
  const ratio = image.naturalWidth / image.naturalHeight;
  if (image.naturalWidth < 520 && ratio > 0.82 && ratio < 1.22) return false;
  return true;
}

export function Thumb({
  article,
  className = "",
}: {
  article: FeedArticle;
  className?: string;
  large?: boolean;
  plainCover?: boolean;
}) {
  const fallback = coverSrc(article);
  const remote = mediaSrc(clearThumbnail(article.thumbnail));
  const [showRemote, setShowRemote] = useState(false);

  return (
    <div className={`relative w-full overflow-hidden bg-yn-raised ${className}`}>
      <img
        src={fallback}
        alt=""
        aria-hidden="true"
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
          fetchPriority="low"
          className={`absolute inset-0 h-full w-full object-cover ${showRemote ? "opacity-100" : "opacity-0"}`}
          onLoad={(event) => setShowRemote(isUsablePhoto(event.currentTarget))}
          onError={() => setShowRemote(false)}
        />
      ) : null}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/80 via-black/25 to-transparent px-2 pb-2 pt-10">
        <span className="rounded bg-black px-1.5 py-0.5 text-[11px] font-bold tracking-wide text-white">
          {formatCompactTimeAgo(postedAt(article))}
        </span>
        <span className="rounded bg-black px-1.5 py-0.5 text-[11px] font-bold tracking-wide text-white">
          {formatReadDuration(article.readTimeMinutes)}
        </span>
      </div>
    </div>
  );
}
