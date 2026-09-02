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
      <article>
        <Thumb article={feed} large className="aspect-video rounded-2xl" />
        <h1 className="article-title mt-4 text-2xl font-bold leading-tight md:text-3xl">
          {article.title}
        </h1>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-[#ff0000] text-sm font-bold">
              {(category?.label || "YN").slice(0, 2).toUpperCase()}
            </span>
            <div>
              <Link href={`/category/${article.category}`} className="font-semibold hover:underline">
                {category?.label} Desk
              </Link>
              <p className="text-xs text-[#aaaaaa]">
                Published by YuToday Staff
              </p>
            </div>
          </div>
          <Link
            href={`/category/${article.category}`}
            className="rounded-full bg-[#272727] px-4 py-2 text-sm font-semibold hover:bg-[#3f3f3f]"
          >
            Subscribe
          </Link>
        </div>
        <p className="mt-3 text-sm text-[#aaaaaa]">
          <ViewsLabel slug={article.slug} initial={article.views} /> · {formatTimeAgo(postedAt(article))} ·{" "}
          {formatReadDuration(feed.readTimeMinutes)} read · {formatDate(postedAt(article))}
        </p>

        <div className="mt-5 rounded-2xl bg-[#212121] p-4 md:p-5">
          <p className="article-lead text-base leading-7">{article.lead}</p>
          {article.keyTakeaways.length ? (
            <div className="mt-5">
              <h2 className="text-sm font-bold uppercase tracking-wide text-[#aaa]">
                Key takeaways
              </h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6">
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
              <h2 className="mb-3 text-xl font-bold">{section.heading}</h2>
              {section.body.split(/\n{2,}/).map((paragraph) => (
                <p key={paragraph.slice(0, 24)} className="mb-4 text-base leading-8 text-[#e5e5e5]">
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
          {article.whatNext ? (
            <section>
              <h2 className="mb-3 text-xl font-bold">What happens next</h2>
              <p className="text-base leading-8 text-[#e5e5e5]">{article.whatNext}</p>
            </section>
          ) : null}
        </div>

        {article.faq.length ? (
          <section className="mt-10">
            <h2 className="mb-4 text-xl font-bold">People also ask</h2>
            <div className="space-y-3">
              {article.faq.map((item) => (
                <details key={item.question} className="rounded-xl bg-[#212121] px-4 py-3">
                  <summary className="cursor-pointer font-semibold">{item.question}</summary>
                  <p className="mt-2 text-sm leading-7 text-[#d0d0d0]">{item.answer}</p>
                </details>
              ))}
            </div>
          </section>
        ) : null}

        <aside className="mt-10 rounded-xl border border-[#3f3f3f] p-4 text-sm leading-6 text-[#aaa]">
          First reported by{" "}
          <a href={article.sourceUrl} className="text-[#3ea6ff] hover:underline" rel="nofollow noopener noreferrer">
            {article.sourceName}
          </a>
          . YuToday rewrites publicly reported facts into an original briefing and does not reproduce the source article.
        </aside>

        {article.tags.length ? (
          <div className="mt-6 flex flex-wrap gap-2">
            {article.tags.map((tag) => (
              <Link
                key={tag}
                href={`/tag/${tag}`}
                className="rounded-full bg-[#272727] px-3 py-1 text-xs hover:bg-[#3f3f3f]"
              >
                #{tag}
              </Link>
            ))}
          </div>
        ) : null}
      </article>

      <aside>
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
