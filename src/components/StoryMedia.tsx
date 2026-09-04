"use client";

import { useState } from "react";
import { clearThumbnail, mediaSrc } from "@/lib/media";
import type { StoryVideo } from "@/lib/types";

export function StoryVideoEmbed({ video, title }: { video: StoryVideo; title: string }) {
  const src =
    video.provider === "youtube"
      ? `https://www.youtube-nocookie.com/embed/${video.id}?rel=0`
      : `https://player.vimeo.com/video/${video.id}`;

  return (
    <figure className="mt-5 overflow-hidden rounded-xl bg-black sm:rounded-2xl">
      <div className="aspect-video">
        <iframe
          src={src}
          title={title}
          className="h-full w-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          loading="lazy"
        />
      </div>
      <figcaption className="bg-yn-raised px-3 py-2 text-xs font-semibold text-yn-muted">
        Watch · video from the originating report
      </figcaption>
    </figure>
  );
}

export function StoryPhoto({ src, alt }: { src: string; alt: string }) {
  const url = mediaSrc(clearThumbnail(src));
  const [visible, setVisible] = useState(false);
  if (!url) return null;
  return (
    <figure
      className={`overflow-hidden rounded-xl bg-yn-raised sm:rounded-2xl ${visible ? "" : "hidden"}`}
    >
      <img
        src={url}
        alt={alt}
        loading="lazy"
        decoding="async"
        className="max-h-[420px] w-full object-cover"
        onLoad={(event) => {
          const image = event.currentTarget;
          if (image.naturalWidth >= 240 && image.naturalHeight >= 140) setVisible(true);
        }}
        onError={() => setVisible(false)}
      />
    </figure>
  );
}
