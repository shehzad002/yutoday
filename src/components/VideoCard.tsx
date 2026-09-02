import Link from "next/link";
import { getCategory } from "@/lib/categories";
import { getRegion } from "@/lib/regions";
import type { FeedArticle } from "@/lib/types";
import { formatTimeAgo, postedAt } from "@/lib/utils";
import { Thumb } from "./Thumb";
import { ViewsLabel } from "./ViewsLabel";

export function VideoCard({ article }: { article: FeedArticle }) {
  const category = getCategory(article.category);
  const region = getRegion(article.region);

  return (
    <article className="min-w-0">
      <Link href={`/news/${article.slug}`} className="group block">
        <Thumb article={article} className="mb-3 aspect-video rounded-xl" />
        <div className="flex gap-3">
          <span
            aria-hidden
            className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#ff0000] text-xs font-bold"
          >
            {(category?.label || "YN").slice(0, 2).toUpperCase()}
          </span>
          <div className="min-w-0">
            <h3 className="line-clamp-2 text-sm font-semibold leading-5 text-[#f1f1f1] group-hover:text-white sm:text-[15px] sm:leading-5">
              {article.title}
            </h3>
            <p className="mt-1 text-xs text-[#aaaaaa]">
              {region?.label || "World"} · {category?.label || article.category}
            </p>
            <p className="text-xs text-[#aaaaaa]">
              <ViewsLabel slug={article.slug} initial={article.views} /> ·{" "}
              {formatTimeAgo(postedAt(article))}
            </p>
          </div>
        </div>
      </Link>
    </article>
  );
}
