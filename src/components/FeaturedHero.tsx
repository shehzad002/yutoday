import Link from "next/link";
import { getCategory } from "@/lib/categories";
import { getRegion } from "@/lib/regions";
import type { FeedArticle } from "@/lib/types";
import { formatTimeAgo, postedAt } from "@/lib/utils";
import { Thumb } from "./Thumb";
import { ViewsLabel } from "./ViewsLabel";

export function FeaturedHero({ article }: { article: FeedArticle }) {
  const category = getCategory(article.category);
  const region = getRegion(article.region);

  return (
    <section className="grid gap-4 sm:gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
      <Link href={`/news/${article.slug}`} className="group block min-w-0">
        <Thumb article={article} large className="aspect-video rounded-xl sm:rounded-2xl" />
      </Link>
      <div className="flex min-w-0 flex-col justify-center">
        <p className="mb-2 text-xs font-bold tracking-[0.16em] text-[#ff4d4d]">LATEST</p>
        <h1 className="article-title text-xl font-bold leading-tight sm:text-2xl md:text-4xl">
          <Link href={`/news/${article.slug}`}>{article.title}</Link>
        </h1>
        <p className="mt-2 text-xs text-[#aaaaaa] sm:mt-3 sm:text-sm">
          {region?.label || "World"} · {category?.label} ·{" "}
          <ViewsLabel slug={article.slug} initial={article.views} /> ·{" "}
          {formatTimeAgo(postedAt(article))}
        </p>
        <p className="article-lead mt-3 line-clamp-3 max-w-xl text-sm leading-6 text-[#d0d0d0] sm:mt-4 md:line-clamp-none md:text-base">
          {article.excerpt}
        </p>
        <div className="mt-4 flex flex-wrap gap-2 sm:mt-5">
          <Link
            href={`/news/${article.slug}`}
            className="btn-light inline-flex min-h-11 items-center rounded-full px-5 py-2 text-sm font-semibold"
          >
            Watch
          </Link>
          <Link
            href={`/category/${article.category}`}
            className="inline-flex min-h-11 items-center rounded-full bg-[#272727] px-5 py-2 text-sm font-semibold hover:bg-[#3f3f3f]"
          >
            More {category?.label}
          </Link>
        </div>
      </div>
    </section>
  );
}
