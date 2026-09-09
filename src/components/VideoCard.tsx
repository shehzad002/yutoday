import Link from "next/link";
import { getCategory } from "@/lib/categories";
import { getRegion } from "@/lib/regions";
import type { FeedArticle } from "@/lib/types";
import { formatTimeAgo, postedAt } from "@/lib/utils";
import { Thumb } from "./Thumb";

export function VideoCard({ article }: { article: FeedArticle }) {
  const category = getCategory(article.category);
  const region = getRegion(article.region);

  return (
    <article className="min-w-0">
      <Link href={`/news/${article.slug}`} className="group block">
        <Thumb article={article} className="mb-3 aspect-video rounded-xl" />
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#8b1e3f]">
          {category?.label || "News"}
          {region?.label ? ` · ${region.label}` : ""}
        </p>
        <h3 className="mt-1 line-clamp-2 text-sm font-semibold leading-5 text-yn-text group-hover:underline sm:text-[15px] sm:leading-5">
          {article.title}
        </h3>
        <p className="mt-1 text-xs leading-5 text-yn-muted">{formatTimeAgo(postedAt(article))}</p>
      </Link>
    </article>
  );
}
