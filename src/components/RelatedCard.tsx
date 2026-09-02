import Link from "next/link";
import { getCategory } from "@/lib/categories";
import type { Article } from "@/lib/types";
import { toFeedArticle } from "@/lib/store";
import { formatTimeAgo, postedAt } from "@/lib/utils";
import { Thumb } from "./Thumb";
import { ViewsLabel } from "./ViewsLabel";

export function RelatedCard({ article }: { article: Article }) {
  const category = getCategory(article.category);

  return (
    <Link href={`/news/${article.slug}`} className="group flex min-w-0 gap-3">
      <Thumb
        article={toFeedArticle(article)}
        className="aspect-video w-[38%] max-w-[168px] shrink-0 rounded-lg sm:h-[94px] sm:w-[168px] sm:aspect-auto"
      />
      <div className="min-w-0 flex-1">
        <h3 className="line-clamp-2 text-sm font-semibold leading-5">{article.title}</h3>
        <p className="mt-1 text-xs text-[#aaaaaa]">{category?.label}</p>
        <p className="text-xs text-[#aaaaaa]">
          <ViewsLabel slug={article.slug} initial={article.views} /> ·{" "}
          {formatTimeAgo(postedAt(article))}
        </p>
      </div>
    </Link>
  );
}
