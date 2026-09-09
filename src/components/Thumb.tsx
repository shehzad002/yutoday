"use client";

import { useState } from "react";
import { coverSrc } from "@/lib/cover";
import { clearThumbnail, mediaSrc } from "@/lib/media";
import { formatCompactTimeAgo, postedAt } from "@/lib/utils";
import type { FeedArticle } from "@/lib/types";

function isUsablePhoto(image: HTMLImageElement) {
  if (image.naturalWidth < 280 || image.naturalHeight < 160) return false;
  const ratio = image.naturalWidth / image.naturalHeight;
  if (ratio > 0.82 && ratio < 1.22 && image.naturalWidth < 900) return false;
  return true;
}

export function Thumb({
  article,
  className = "",
  large = false,
}: {
  article: FeedArticle;
  className?: string;
  large?: boolean;
  plainCover?: boolean;
}) {
  const fallback = coverSrc(article);
  const remote = mediaSrc(clearThumbnail(article.thumbnail));
  const [src, setSrc] = useState(remote || fallback);
  const [usedFallback, setUsedFallback] = useState(!remote);

  return (
    <div className={`relative w-full overflow-hidden bg-yn-raised ${className}`}>
      <img
        src={src}
        alt={article.title}
        loading="lazy"
        decoding="async"
        fetchPriority={remote ? "low" : "auto"}
        className="absolute inset-0 h-full w-full object-cover"
        onLoad={(event) => {
          if (usedFallback || !remote) return;
          if (!isUsablePhoto(event.currentTarget)) {
            setUsedFallback(true);
            setSrc(fallback);
          }
        }}
        onError={() => {
          if (usedFallback) return;
          setUsedFallback(true);
          setSrc(fallback);
        }}
      />
      {large ? null : (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/55 via-black/10 to-transparent px-2 pb-2 pt-8">
          <span className="rounded bg-black/80 px-1.5 py-0.5 text-[11px] font-semibold tracking-wide text-white">
            {formatCompactTimeAgo(postedAt(article))}
          </span>
        </div>
      )}
    </div>
  );
}
