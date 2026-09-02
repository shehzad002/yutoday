"use client";

import { useEffect, useState } from "react";
import { formatViews } from "@/lib/utils";

export function ViewsLabel({ slug, initial = 0 }: { slug: string; initial?: number }) {
  const [views, setViews] = useState(initial);

  useEffect(() => {
    let active = true;
    fetch(`/api/views?slug=${encodeURIComponent(slug)}`)
      .then((response) => response.json())
      .then((data) => {
        if (active && typeof data.views === "number") setViews(data.views);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [slug]);

  return <>{formatViews(views)}</>;
}
