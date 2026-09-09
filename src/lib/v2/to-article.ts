/**
 * Turns a validated V2 draft into the article shape the live site stores and
 * renders. The draft carries its own research and fact graph, which the site
 * has no use for; what crosses this boundary is the finished piece plus the
 * provenance a reader needs to check it.
 */
import type { Article } from "../types";
import { clearThumbnail } from "../media";
import { datedSlug } from "../keep-pages";
import { enrichStories } from "../thumbnail";
import type { V2DraftArticle } from "./types";

const WORDS_PER_MINUTE = 220;

function readTime(draft: V2DraftArticle): number {
  const words =
    draft.wordCount ||
    `${draft.lead} ${draft.sections.map((s) => s.body).join(" ")}`.split(/\s+/).filter(Boolean)
      .length;
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

/**
 * Every story the site publishes says where it came from. The draft names each
 * source it verified against, and the article keeps the whole list rather than
 * only the one it happened to be seeded from.
 */
function attributionSection(draft: V2DraftArticle): { heading: string; body: string } | null {
  const cited = draft.sources.filter((source) => source.url);
  if (!cited.length) return null;
  const names = [...new Set(cited.map((source) => source.name).filter(Boolean))];
  return {
    heading: "Sources",
    body: `Reported from ${names.join(", ")}. This story was written from facts each of these outlets reported independently.`,
  };
}

/**
 * A story with no picture still has to look like a story on the index, so the
 * source pages are asked for their own lead image before falling back to none.
 */
async function findImage(draft: V2DraftArticle): Promise<string> {
  const existing = clearThumbnail(draft.thumbnail);
  if (existing) return existing;
  try {
    const enriched = await enrichStories(
      draft.sources.slice(0, 3).map((source) => ({
        title: source.title || draft.title,
        url: source.url,
        description: source.description || draft.excerpt,
        sourceName: source.name,
        discovery: "publisher-rss" as const,
      })),
    );
    for (const item of enriched) {
      const image = clearThumbnail(item?.thumbnail?.src, item?.thumbnail?.original);
      if (image) return image;
    }
  } catch {
    // A missing picture must never stop a verified story from publishing.
  }
  return "";
}

export async function v2DraftToArticle(
  draft: V2DraftArticle,
): Promise<Omit<Article, "id" | "views">> {
  const now = new Date().toISOString();
  const attribution = attributionSection(draft);
  return {
    slug: datedSlug(draft.proposedSlug, now),
    title: draft.title,
    seoTitle: draft.seoTitle || draft.title,
    metaDescription: draft.metaDescription,
    excerpt: draft.excerpt,
    lead: draft.lead,
    sections: attribution ? [...draft.sections, attribution] : draft.sections,
    keyTakeaways: draft.claims.slice(0, 4).map((claim) => claim.claim),
    faq: [],
    whatNext: "",
    category: draft.category,
    region: draft.region,
    tags: draft.tags,
    keywords: draft.keywords,
    thumbnail: await findImage(draft),
    images: draft.images,
    sourceUrl: draft.sourceUrl,
    sourceName: draft.sourceName,
    publishedAt: now,
    updatedAt: now,
    readTimeMinutes: readTime(draft),
    writtenBy: "ai",
  };
}
