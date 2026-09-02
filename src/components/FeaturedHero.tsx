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
    <section className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)]">
      <Link href={`/news/${article.slug}`} className="group block">
        <Thumb article={article} large className="aspect-video rounded-2xl" />
      </Link>
      <div className="flex flex-col justify-center">
        <p className="mb-2 text-xs font-bold tracking-[0.16em] text-[#ff4d4d]">
          LATEST
        </p>
        <h1 className="article-title text-2xl font-bold leading-tight md:text-4xl">
          <Link href={`/news/${article.slug}`}>{article.title}</Link>
        </h1>
        <p className="mt-3 text-sm text-[#aaaaaa]">
          {region?.label || "World"} · {category?.label} ·{" "}
          <ViewsLabel slug={article.slug} initial={article.views} /> ·{" "}
          {formatTimeAgo(postedAt(article))}
        </p>
        <p className="article-lead mt-4 max-w-xl text-sm leading-6 text-[#d0d0d0] md:text-base">
          {article.excerpt}
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link
            href={`/news/${article.slug}`}
            className="btn-light rounded-full px-5 py-2 text-sm font-semibold"
          >
            Watch
          </Link>
          <Link
            href={`/category/${article.category}`}
            className="rounded-full bg-[#272727] px-5 py-2 text-sm font-semibold hover:bg-[#3f3f3f]"
          >
            More {category?.label}
          </Link>
        </div>
      </div>
    </section>
  );
}
