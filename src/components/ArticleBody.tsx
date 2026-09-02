import Link from "next/link";
import { getCategory } from "@/lib/categories";
import type { Article } from "@/lib/types";
import { formatDate, formatReadDuration, formatTimeAgo, postedAt } from "@/lib/utils";
import { toFeedArticle } from "@/lib/store";
import { RelatedCard } from "./RelatedCard";
import { Thumb } from "./Thumb";
import { ViewTracker } from "./ViewTracker";
import { ViewsLabel } from "./ViewsLabel";

export function ArticleBody({
  article,
  related,
}: {
  article: Article;
  related: Article[];
}) {
  const category = getCategory(article.category);
  const feed = toFeedArticle(article);

  return (
    <div className="grid gap-8 pt-2 lg:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
      <ViewTracker slug={article.slug} />
      <article className="min-w-0">
        <Thumb article={feed} large className="aspect-video rounded-xl sm:rounded-2xl" />
        <h1 className="article-title mt-4 text-xl font-bold leading-tight sm:text-2xl md:text-3xl">
          {article.title}
        </h1>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#ff0000] text-sm font-bold">
              {(category?.label || "YN").slice(0, 2).toUpperCase()}
            </span>
            <div className="min-w-0">
              <Link href={`/category/${article.category}`} className="font-semibold hover:underline">
                {category?.label} Desk
              </Link>
              <p className="text-xs text-[#aaaaaa]">Published by YuToday Staff</p>
            </div>
          </div>
          <Link
            href={`/category/${article.category}`}
            className="inline-flex min-h-11 items-center rounded-full bg-[#272727] px-4 py-2 text-sm font-semibold hover:bg-[#3f3f3f]"
          >
            Subscribe
          </Link>
        </div>
        <p className="mt-3 text-sm text-[#aaaaaa]">
          <ViewsLabel slug={article.slug} initial={article.views} /> ·{" "}
          {formatTimeAgo(postedAt(article))} · {formatReadDuration(feed.readTimeMinutes)} read
          <span className="mt-1 block text-xs text-[#717171] md:mt-0 md:inline md:before:content-['·_']">
            {formatDate(postedAt(article))}
          </span>
        </p>

        <div className="mt-5 rounded-2xl bg-[#212121] p-4 md:p-5">
          <p className="article-lead text-[15px] leading-7 sm:text-base">{article.lead}</p>
          {article.keyTakeaways.length ? (
            <div className="mt-5">
              <h2 className="text-sm font-bold uppercase tracking-wide text-[#aaa]">
                Key takeaways
              </h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-6">
                {article.keyTakeaways.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <div className="prose-news mt-8 space-y-8">
          {article.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="mb-3 text-lg font-bold sm:text-xl">{section.heading}</h2>
              {section.body.split(/\n{2,}/).map((paragraph) => (
                <p
                  key={paragraph.slice(0, 24)}
                  className="mb-4 text-[15px] leading-7 text-[#e5e5e5] sm:text-base sm:leading-8"
                >
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
          {article.whatNext ? (
            <section>
              <h2 className="mb-3 text-lg font-bold sm:text-xl">What happens next</h2>
              <p className="text-[15px] leading-7 text-[#e5e5e5] sm:text-base sm:leading-8">
                {article.whatNext}
              </p>
            </section>
          ) : null}
        </div>

        {article.faq.length ? (
          <section className="mt-10">
            <h2 className="mb-4 text-lg font-bold sm:text-xl">People also ask</h2>
            <div className="space-y-3">
              {article.faq.map((item) => (
                <details key={item.question} className="rounded-xl bg-[#212121] px-4 py-3">
                  <summary className="cursor-pointer py-1 font-semibold">{item.question}</summary>
                  <p className="mt-2 text-sm leading-7 text-[#d0d0d0]">{item.answer}</p>
                </details>
              ))}
            </div>
          </section>
        ) : null}

        <aside className="mt-10 break-words rounded-xl border border-[#3f3f3f] p-4 text-sm leading-6 text-[#aaa]">
          First reported by{" "}
          <a
            href={article.sourceUrl}
            className="break-all text-[#3ea6ff] hover:underline"
            rel="nofollow noopener noreferrer"
          >
            {article.sourceName}
          </a>
          . YuToday rewrites publicly reported facts into an original briefing and does not reproduce
          the source article.
        </aside>

        {article.tags.length ? (
          <div className="mt-6 flex flex-wrap gap-2">
            {article.tags.map((tag) => (
              <Link
                key={tag}
                href={`/tag/${tag}`}
                className="inline-flex min-h-10 items-center rounded-full bg-[#272727] px-3 py-2 text-xs hover:bg-[#3f3f3f]"
              >
                #{tag}
              </Link>
            ))}
          </div>
        ) : null}
      </article>

      <aside className="min-w-0">
        <h2 className="mb-4 text-base font-bold">Up next</h2>
        <div className="space-y-4">
          {related.map((item) => (
            <RelatedCard key={item.slug} article={item} />
          ))}
        </div>
      </aside>
    </div>
  );
}
