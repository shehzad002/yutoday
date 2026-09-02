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
    <Link href={`/news/${article.slug}`} className="group flex gap-2">
      <Thumb article={toFeedArticle(article)} className="h-[94px] w-[168px] shrink-0 rounded-lg" />
      <div className="min-w-0">
        <h3 className="line-clamp-2 text-sm font-semibold leading-5">{article.title}</h3>
        <p className="mt-1 text-xs text-[#aaaaaa]">{category?.label}</p>
        <p className="text-xs text-[#aaaaaa]">
          <ViewsLabel slug={article.slug} initial={article.views} /> · {formatTimeAgo(postedAt(article))}
        </p>
      </div>
    </Link>
  );
}
