import Link from "next/link";
import { getCategory } from "@/lib/categories";
import { displayLead, displaySections, displayTakeaways } from "@/lib/display-article";
import { getRegion } from "@/lib/regions";
import type { Article } from "@/lib/types";
import { clearThumbnail } from "@/lib/media";
import { cleanSourceName } from "@/lib/story-quality";
import {
  formatDate,
  formatReadDuration,
  formatTimeAgo,
  isGenericBriefing,
  postedAt,
  sanitizeBriefing,
  slugify,
} from "@/lib/utils";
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
  const sections = displaySections(article);
  const takeaways = displayTakeaways(article, sections);
  const lead = displayLead(article);
  const next = isGenericBriefing(article.whatNext || "")
    ? ""
    : sanitizeBriefing(article.whatNext || "", 360);
  const sourceName = cleanSourceName(article.sourceName, article.sourceUrl);

  return (
    <div className="grid gap-10 pt-2 lg:grid-cols-[minmax(0,38rem)_minmax(260px,1fr)]">
      <article className="min-w-0">
        <nav aria-label="Breadcrumb" className="mb-4 text-xs text-yn-muted">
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

        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-yn-red">
          {category?.label || "News"}
          {region?.label ? ` · ${region.label}` : ""}
        </p>
        <h1 className="article-title mt-2 font-serif text-[1.65rem] font-bold leading-[1.15] tracking-tight sm:text-4xl">
          {article.title}
        </h1>
        {lead ? (
          <p className="article-lead mt-3 max-w-xl text-[17px] leading-7 text-yn-muted sm:text-lg sm:leading-8">
            {lead}
          </p>
        ) : null}

        <div className="mt-4 flex items-center justify-between gap-3 border-y border-yn-line py-3">
          <div>
            <p className="text-sm font-semibold">YuToday Staff</p>
            <p className="text-xs text-yn-muted">
              <time dateTime={postedAt(article)}>{formatTimeAgo(postedAt(article))}</time>
              <span> · {formatReadDuration(feed.readTimeMinutes)}</span>
              <span> · {formatDate(postedAt(article))}</span>
            </p>
          </div>
          <Link
            href={`/category/${article.category}`}
            className="shrink-0 rounded-full bg-yn-chip px-3 py-1 text-xs font-semibold"
          >
            {category?.label} desk
          </Link>
        </div>

        {article.video ? (
          <StoryVideoEmbed video={article.video} title={article.title} />
        ) : (
          <Thumb article={feed} large className="mt-5 aspect-video rounded-xl" />
        )}

        {takeaways.length ? (
          <div className="mt-6 border-l-4 border-yn-red pl-4">
            <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-yn-muted">
              Key takeaways
            </h2>
            <ul className="mt-2 space-y-2 text-[15px] leading-6">
              {takeaways.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="mt-8 space-y-8">
          {sections.map((section, index) => (
            <section key={`${section.heading}-${index}`}>
              <h2 className="mb-3 font-serif text-xl font-bold">{section.heading}</h2>
              <p className="text-[16px] leading-8 text-yn-text">{section.body}</p>
              {photos[index] ? (
                <div className="mt-5">
                  <StoryPhoto src={photos[index]} alt={article.title} />
                </div>
              ) : null}
            </section>
          ))}
          {photos.slice(sections.length).map((src) => (
            <StoryPhoto key={src} src={src} alt={article.title} />
          ))}
          {next ? (
            <section>
              <h2 className="mb-3 font-serif text-xl font-bold">What happens next</h2>
              <p className="text-[16px] leading-8 text-yn-text">{next}</p>
            </section>
          ) : null}
        </div>

        <aside className="mt-10 text-sm leading-6 text-yn-muted">
          First reported by{" "}
          <a
            href={article.sourceUrl}
            className="text-yn-link hover:underline"
            rel="nofollow noopener noreferrer"
          >
            {sourceName}
          </a>
          . This is a YuToday briefing of publicly reported facts.
        </aside>

        {(article.tags || []).length ? (
          <div className="mt-6 flex flex-wrap gap-2">
            {(article.tags || []).map((tag) => (
              <Link
                key={tag}
                href={`/tag/${slugify(tag)}`}
                className="rounded-full bg-yn-chip px-3 py-1.5 text-xs hover:bg-yn-hover"
              >
                #{tag}
              </Link>
            ))}
          </div>
        ) : null}
      </article>

      <aside className="min-w-0 lg:pt-8">
        <h2 className="mb-4 text-sm font-bold uppercase tracking-[0.1em] text-yn-muted">
          More stories
        </h2>
        <div className="space-y-4">
          {related.map((item) => (
            <RelatedCard key={item.slug} article={item} />
          ))}
        </div>
      </aside>
    </div>
  );
}
