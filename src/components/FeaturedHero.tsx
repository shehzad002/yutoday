import Link from "next/link";
import { getCategory } from "@/lib/categories";
import { getRegion } from "@/lib/regions";
import type { FeedArticle } from "@/lib/types";
import { formatTimeAgo, postedAt } from "@/lib/utils";
import { Thumb } from "./Thumb";

export function FeaturedHero({ article }: { article: FeedArticle }) {
  const category = getCategory(article.category);
  const region = getRegion(article.region);

  return (
    <section className="grid min-w-0 gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(260px,1fr)] lg:items-center">
      <Link href={`/news/${article.slug}`} className="group block min-w-0">
        <Thumb article={article} className="aspect-video rounded-xl sm:rounded-2xl" />
      </Link>
      <div className="flex min-w-0 flex-col justify-center">
        <p className="mb-2 text-xs font-bold tracking-[0.16em] text-yn-red">LATEST</p>
        <h2 className="article-title text-xl font-bold leading-tight sm:text-2xl lg:text-3xl">
          <Link href={`/news/${article.slug}`}>{article.title}</Link>
        </h2>
        <p className="mt-2 text-xs sm:mt-3 sm:text-sm">
          <span className="text-yn-muted">
            {region?.label || "World"} · {category?.label}
          </span>
          <span className="font-semibold text-yn-text"> · {formatTimeAgo(postedAt(article))}</span>
        </p>
        <p className="article-lead mt-3 line-clamp-3 max-w-xl text-sm leading-6 text-yn-muted sm:mt-4 md:text-base">
          {article.excerpt}
        </p>
      </div>
    </section>
  );
}
