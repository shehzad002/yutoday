import Link from "next/link";
import { getCategory } from "@/lib/categories";
import { getRegion } from "@/lib/regions";
import type { Article } from "@/lib/types";
import { clearThumbnail } from "@/lib/media";
import { cleanNewsText, formatDate, formatReadDuration, formatTimeAgo, postedAt } from "@/lib/utils";
import { toFeedArticle } from "@/lib/store";
import { RelatedCard } from "./RelatedCard";
import { StoryPhoto, StoryVideoEmbed } from "./StoryMedia";
import { Thumb } from "./Thumb";

export function ArticleBody({
  article,
  related,
}: {
  article: Article;
  related: Article[];
}) {
  const category = getCategory(article.category);
  const region = getRegion(article.region);
  const feed = toFeedArticle(article);
  const photos = (article.images || []).map((src) => clearThumbnail(src)).filter(Boolean);

  return (
    <div className="grid gap-8 pt-2 lg:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
      <article className="min-w-0">
        <nav aria-label="Breadcrumb" className="mb-3 text-xs text-yn-muted">
          <ol className="flex flex-wrap items-center gap-1">
            <li>
              <Link href="/" className="hover:text-yn-text hover:underline">
                Latest news
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <Link href={`/category/${article.category}`} className="hover:text-yn-text hover:underline">
                {category?.label || "News"}
              </Link>
            </li>
            {article.region ? (
              <>
                <li aria-hidden="true">/</li>
                <li>
                  <Link href={`/region/${article.region}`} className="hover:text-yn-text hover:underline">
                    {region?.label || article.region.replace(/-/g, " ")}
                  </Link>
                </li>
              </>
            ) : null}
          </ol>
        </nav>
        {article.video ? (
          <StoryVideoEmbed video={article.video} title={article.title} />
        ) : (
          <Thumb article={feed} large className="aspect-video rounded-xl sm:rounded-2xl" />
        )}
        <h1 className="article-title mt-4 text-xl font-bold leading-tight sm:text-2xl md:text-3xl">
          {article.title}
        </h1>
        <p className="mt-2 text-sm font-semibold text-yn-muted">
          {article.onDemand
            ? "Archive briefing · found via search"
            : `Latest ${category?.label?.toLowerCase() || "news"} briefing`}
        </p>
        <div className="mt-3 flex min-w-0 items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-yn-red text-sm font-bold">
            {(category?.label || "YN").slice(0, 2).toUpperCase()}
          </span>
          <div className="min-w-0">
            <Link href={`/category/${article.category}`} className="font-semibold hover:underline">
              {category?.label} Desk
            </Link>
            <p className="text-xs text-yn-muted">
              By <span className="font-medium text-yn-text">YuToday Staff</span>
            </p>
          </div>
        </div>
        <p className="mt-3 text-sm">
          <time dateTime={postedAt(article)} className="font-semibold text-yn-text">
            {formatTimeAgo(postedAt(article))}
          </time>
          <span className="text-yn-muted"> · {formatReadDuration(feed.readTimeMinutes)} read</span>
          <span className="mt-1 block text-xs font-medium text-yn-text md:mt-0 md:inline md:before:content-['·_']">
            {formatDate(postedAt(article))}
          </span>
        </p>

        <div className="mt-5 rounded-2xl bg-yn-raised p-4 md:p-5">
          <p className="article-lead text-[15px] leading-7 sm:text-base">{cleanNewsText(article.lead)}</p>
          {article.keyTakeaways.length ? (
            <div className="mt-5">
              <h2 className="text-sm font-bold uppercase tracking-wide text-yn-muted">
                Key takeaways
              </h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-6">
                {article.keyTakeaways.map((item) => (
                  <li key={item}>{cleanNewsText(item)}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        {article.video && article.thumbnail ? (
          <div className="mt-6">
            <Thumb article={feed} large className="aspect-video rounded-xl sm:rounded-2xl" />
          </div>
        ) : null}

        <div className="prose-news mt-8 space-y-8">
          {article.sections.map((section, index) => (
            <section key={section.heading}>
              <h2 className="mb-3 text-lg font-bold sm:text-xl">{section.heading}</h2>
              {section.body.split(/\n{2,}/).map((paragraph) => (
                <p
                  key={paragraph.slice(0, 24)}
                  className="mb-4 text-[15px] leading-7 text-yn-text sm:text-base sm:leading-8"
                >
                  {cleanNewsText(paragraph)}
                </p>
              ))}
              {photos[index] ? (
                <div className="mt-5">
                  <StoryPhoto src={photos[index]} alt={article.title} />
                </div>
              ) : null}
            </section>
          ))}
          {photos.slice(article.sections.length).map((src) => (
            <StoryPhoto key={src} src={src} alt={article.title} />
          ))}
          {article.whatNext ? (
            <section>
              <h2 className="mb-3 text-lg font-bold sm:text-xl">What happens next</h2>
              <p className="text-[15px] leading-7 text-yn-text sm:text-base sm:leading-8">
                {cleanNewsText(article.whatNext)}
              </p>
            </section>
          ) : null}
        </div>

        {article.faq.length ? (
          <section className="mt-10">
            <h2 className="mb-4 text-lg font-bold sm:text-xl">People also ask</h2>
            <div className="space-y-3">
              {article.faq.map((item) => (
                <details key={item.question} className="rounded-xl bg-yn-raised px-4 py-3">
                  <summary className="cursor-pointer py-1 font-semibold">{item.question}</summary>
                  <p className="mt-2 text-sm leading-7 text-yn-muted">{cleanNewsText(item.answer)}</p>
                </details>
              ))}
            </div>
          </section>
        ) : null}

        <aside className="mt-10 break-words rounded-xl border border-yn-line p-4 text-sm leading-6 text-yn-muted">
          First reported by{" "}
          <a
            href={article.sourceUrl}
            className="break-all text-yn-link hover:underline"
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
                className="inline-flex min-h-10 items-center rounded-full bg-yn-chip px-3 py-2 text-xs hover:bg-yn-hover"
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
