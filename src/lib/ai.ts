import { CATEGORIES, isCategorySlug } from "./categories";
import { isNearDuplicateTitle } from "./dedupe";
import { pickClusterLead } from "./thumbnail";
import { briefingFromSourceUrl, compileBriefingFromParagraphs } from "./source-article";
import {
  SkipStoryError,
  cleanSourceName,
  isCelebrityGossip,
  isGenericBriefing,
  isNonNewsContent,
  isShallowBriefing,
  sourceTextLength,
  uniqueProseStats,
} from "./story-quality";
import type { Article, ArticleFaq, ArticleSection, DiscoveredNewsItem } from "./types";
import { clearThumbnail } from "./media";
import {
  clampText,
  cleanHeadline,
  cleanNewsText,
  estimateReadMinutes,
  hostnameFromUrl,
  isRelatedHeadlineDump,
  slugify,
  titleLooksTruncated,
} from "./utils";

type DeskDraft = {
  title: string;
  seoTitle: string;
  metaDescription: string;
  slug: string;
  excerpt: string;
  lead: string;
  sections: ArticleSection[];
  keyTakeaways: string[];
  faq: ArticleFaq[];
  whatNext: string;
  tags: string[];
  keywords: string[];
  category: string;
};

function sourceName(item: DiscoveredNewsItem) {
  return cleanSourceName(item.sourceName || "", item.url) || hostnameFromUrl(item.url);
}

const CATEGORY_RULES: [string, string[]][] = [
  ["sports", ["nfl", "nba", "mlb", "soccer", "football", "tennis", "olympics", "match"]],
  ["politics", ["election", "president", "congress", "senate", "white house", "governor", "vote"]],
  ["business", ["stock", "market", "economy", "fed", "inflation", "shares", "earnings"]],
  ["technology", ["apple", "google", "microsoft", "app", "chip", "software", "cyber"]],
  ["science", ["nasa", "space", "study", "researchers", "scientists"]],
  ["health", ["hospital", "vaccine", "cdc", "outbreak", "doctor", "medical"]],
  ["entertainment", ["movie", "oscar", "netflix", "celebrity", "album", "actor", "this morning", "co-parenting", "fashion", "dress", "high street"]],
  ["climate", ["climate", "hurricane", "wildfire", "flood", "emissions"]],
];

export function inferCategoryFallback(item: DiscoveredNewsItem) {
  const text = `${item.title} ${item.description || ""}`.toLowerCase();
  if (
    /\b(crash|collision|killed|fatal|tributes?|police)\b/.test(text) &&
    !/\b(stock|market|server|app|iphone|software)\b/.test(text)
  ) {
    return "world";
  }
  if (item.categoryHint && isCategorySlug(item.categoryHint)) return item.categoryHint;
  for (const [slug, words] of CATEGORY_RULES) {
    if (words.some((word) => text.includes(word))) return slug;
  }
  return "world";
}

function uniqueSnippets(item: DiscoveredNewsItem) {
  const seen = new Set<string>();
  const bits: string[] = [];
  for (const raw of [item.description, ...(item.extra_snippets || []), ...(item.facts || [])]) {
    const text = cleanNewsText(raw || "");
    if (!text || text.length < 40 || isGenericBriefing(text)) continue;
    const key = text.slice(0, 80).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    bits.push(text);
  }
  return bits;
}

function fallbackDraft(item: DiscoveredNewsItem, category: string): DeskDraft | null {
  const bits = uniqueSnippets(item);
  const compiled = compileBriefingFromParagraphs({
    title: item.title,
    url: item.url,
    sourceName: sourceName(item),
    paragraphs: bits,
    category,
  });
  if (!compiled) return null;
  return {
    title: compiled.title,
    seoTitle: compiled.seoTitle,
    metaDescription: compiled.metaDescription,
    slug: compiled.slug,
    excerpt: compiled.excerpt,
    lead: compiled.lead,
    sections: compiled.sections,
    keyTakeaways: compiled.keyTakeaways,
    faq: compiled.faq,
    whatNext: compiled.whatNext,
    tags: compiled.tags,
    keywords: compiled.keywords,
    category: compiled.category,
  };
}

function extractJson(raw: string) {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  return (fenced?.[1] || raw).trim();
}

async function completeMistral(prompt: string, temperature = 0.3, system?: string) {
  const apiKey = process.env.MISTRAL_API_KEY;
  if (!apiKey) return null;

  const model = process.env.MISTRAL_MODEL || "mistral-small-latest";
  const response = await fetch("https://api.mistral.ai/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(process.env.VERCEL ? 12_000 : 20_000),
    body: JSON.stringify({
      model,
      temperature,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            system ||
            "You are a YuToday staff editor. Write original news briefings for readers and search. Never copy a source article verbatim. Never mention artificial intelligence, language models, automation, or how the newsroom is staffed. Return only valid JSON.",
        },
        { role: "user", content: prompt },
      ],
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Mistral request failed (${response.status}): ${body.slice(0, 240)}`);
  }

  const data = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  return data.choices?.[0]?.message?.content || null;
}

function parseDraft(raw: string, fallback: DeskDraft): DeskDraft {
  try {
    const parsed = JSON.parse(extractJson(raw)) as Partial<DeskDraft>;
    const sections = Array.isArray(parsed.sections)
      ? parsed.sections.filter((section) => section.heading && section.body)
      : fallback.sections;
    const faq = Array.isArray(parsed.faq)
      ? parsed.faq.filter((item) => item.question && item.answer)
      : fallback.faq;

    return {
      title: cleanHeadline(parsed.title?.trim() || fallback.title),
      seoTitle: clampText(parsed.seoTitle?.trim() || fallback.seoTitle, 60),
      metaDescription: clampText(
        parsed.metaDescription?.trim() || fallback.metaDescription,
        160,
      ),
      slug: slugify(parsed.slug || parsed.title || fallback.slug),
      excerpt: parsed.excerpt?.trim() || fallback.excerpt,
      lead: parsed.lead?.trim() || fallback.lead,
      sections: sections.length >= 1 ? sections : fallback.sections,
      keyTakeaways:
        parsed.keyTakeaways?.filter(Boolean).slice(0, 6) || fallback.keyTakeaways,
      faq: faq.length >= 2 ? faq : fallback.faq,
      whatNext: parsed.whatNext?.trim() || fallback.whatNext,
      tags: parsed.tags?.filter(Boolean).slice(0, 8) || fallback.tags,
      keywords: parsed.keywords?.filter(Boolean).slice(0, 8) || fallback.keywords,
      category: parsed.category && isCategorySlug(parsed.category)
        ? parsed.category
        : fallback.category,
    };
  } catch {
    return fallback;
  }
}

export async function classifyNewsItems(items: DiscoveredNewsItem[]) {
  const fallback = items.map((item) => inferCategoryFallback(item));
  if (!items.length || process.env.VERCEL) return fallback;

  const lines = items
    .map((item, index) => `${index}. ${item.title} — ${(item.description || "").slice(0, 160)}`)
    .join("\n");

  try {
    const raw = await completeMistral(
      `Classify each numbered headline into one category slug.
Allowed: ${CATEGORIES.map((entry) => entry.slug).join(", ")}
Headlines:
${lines}
Return JSON: {"items":[{"index":0,"category":"world"}]}`,
      0.1,
      "You classify news headlines. Return only valid JSON. Never mention AI.",
    );
    if (!raw) return fallback;
    const parsed = JSON.parse(extractJson(raw)) as {
      items?: { index?: number; category?: string }[];
    };
    return items.map((item, index) => {
      const hit = parsed.items?.find((entry) => entry.index === index);
      if (hit?.category && isCategorySlug(hit.category)) return hit.category;
      return fallback[index] || inferCategoryFallback(item);
    });
  } catch {
    return fallback;
  }
}

export async function clusterNewsItems(items: DiscoveredNewsItem[]) {
  if (items.length <= 1) return items;

  const grouped: DiscoveredNewsItem[][] = [];
  for (const item of items) {
    const bucket = grouped.find((cluster) =>
      cluster.some(
        (other) =>
          other.url === item.url || isNearDuplicateTitle(other.title, item.title),
      ),
    );
    if (bucket) bucket.push(item);
    else grouped.push([item]);
  }

  let clusters = grouped;
  if (!process.env.VERCEL && grouped.length > 3 && grouped.length <= 24) {
    try {
      const lines = items
        .map((item, index) => `${index}. ${item.title} (${item.sourceName || ""})`)
        .join("\n");
      const raw = await completeMistral(
        `Group numbered headlines that are the same news event. Different events stay separate.
Headlines:
${lines}
Return JSON: {"groups":[[0,4],[1],[2,3]]}`,
        0.1,
        "You cluster duplicate news headlines. Return only valid JSON.",
      );
      if (raw) {
        const parsed = JSON.parse(extractJson(raw)) as { groups?: number[][] };
        if (Array.isArray(parsed.groups) && parsed.groups.length) {
          const used = new Set<number>();
          const next: DiscoveredNewsItem[][] = [];
          for (const group of parsed.groups) {
            const cluster = group
              .filter((index) => items[index] && !used.has(index))
              .map((index) => {
                used.add(index);
                return items[index];
              });
            if (cluster.length) next.push(cluster);
          }
          items.forEach((item, index) => {
            if (!used.has(index)) next.push([item]);
          });
          clusters = next;
        }
      }
    } catch {
      clusters = grouped;
    }
  }

  return clusters.map((cluster) => {
    const lead = pickClusterLead(cluster);
    const image = cluster.find((item) => item.thumbnail?.src || item.thumbnail?.original);
    const realUrl = cluster.find((item) => item.url && !/news\.google\.com/i.test(item.url));
    const snippets = cluster
      .map((item) => item.description)
      .filter(Boolean)
      .slice(0, 5) as string[];
    return {
      ...lead,
      url: realUrl?.url || lead.url,
      sourceName: realUrl?.sourceName || lead.sourceName,
      thumbnail: image?.thumbnail || lead.thumbnail,
      extra_snippets: [...new Set([...(lead.extra_snippets || []), ...snippets])].slice(0, 6),
    };
  });
}

export async function extractFacts(item: DiscoveredNewsItem) {
  if (process.env.VERCEL) return item.facts || [];
  const snippets = [item.description, ...(item.extra_snippets || [])].filter(Boolean).join("\n");
  try {
    const raw = await completeMistral(
      `Extract only confirmed facts from this news item. No invented details.
Headline: ${item.title}
Outlet: ${sourceName(item)}
Text:
${snippets || "(headline only)"}
Return JSON: {"facts":["..."],"who":"","what":"","when":"","where":""}`,
      0.1,
      "You extract verified news facts. If unknown, say unconfirmed. Return only valid JSON.",
    );
    if (!raw) return item.facts || [];
    const parsed = JSON.parse(extractJson(raw)) as {
      facts?: string[];
      who?: string;
      what?: string;
      when?: string;
      where?: string;
    };
    const structured = [parsed.who, parsed.what, parsed.when, parsed.where]
      .map((value) => value?.trim())
      .filter(Boolean) as string[];
    return [...new Set([...(parsed.facts || []), ...structured])].slice(0, 10);
  } catch {
    return item.facts || [];
  }
}

function titleShell(item: DiscoveredNewsItem, category: string): DeskDraft {
  const title = cleanHeadline(item.title.replace(/\s+\|\s+.+$/, ""));
  return {
    title,
    seoTitle: clampText(title, 60),
    metaDescription: title,
    slug: slugify(title),
    excerpt: "",
    lead: "",
    sections: [],
    keyTakeaways: [],
    faq: [],
    whatNext: "",
    tags: [category],
    keywords: [],
    category,
  };
}

function draftIsPublishable(draft: DeskDraft | null) {
  if (!draft) return false;
  if (isNonNewsContent(draft.title, `${draft.lead} ${draft.excerpt}`)) return false;
  if (titleLooksTruncated(draft.title) || titleLooksTruncated(draft.seoTitle || "")) return false;
  const bodies = draft.sections.map((section) => section.body).filter(Boolean);
  const parts = [draft.lead, ...bodies];
  const body = parts.join(" ");
  if (isGenericBriefing(body) || isGenericBriefing(draft.lead)) return false;
  if (isRelatedHeadlineDump(body) || isRelatedHeadlineDump(draft.lead || "")) return false;
  if (isShallowBriefing(parts)) return false;
  if (bodies.length < 2) return false;
  const useful = bodies.filter(
    (section) =>
      section.length >= 120 &&
      !isGenericBriefing(section) &&
      !isRelatedHeadlineDump(section) &&
      section.toLowerCase() !== draft.title.toLowerCase(),
  );
  if (useful.length < 2) return false;
  const stats = uniqueProseStats(parts);
  if (stats.sentences < 4 || stats.chars < 520) return false;
  return sourceTextLength([body]) >= 520;
}

export async function writeArticleFromNews(
  item: DiscoveredNewsItem,
  category: string,
  region = "united-states",
): Promise<Omit<Article, "id" | "views">> {
  if (isCelebrityGossip(item.title, `${item.description || ""} ${item.extra_snippets?.join(" ") || ""}`)) {
    throw new SkipStoryError("not news");
  }
  if (isNonNewsContent(item.title, `${item.description || ""} ${item.extra_snippets?.join(" ") || ""}`)) {
    throw new SkipStoryError("not news");
  }
  if (titleLooksTruncated(cleanHeadline(item.title))) {
    throw new SkipStoryError("truncated title");
  }

  const outlet = sourceName(item);
  const fromSource = await briefingFromSourceUrl({
    title: item.title,
    url: item.url,
    sourceName: outlet,
    category,
    description: item.description,
    extra_snippets: item.extra_snippets,
  });
  const sourceDraft: DeskDraft | null = fromSource
    ? {
        title: fromSource.title,
        seoTitle: fromSource.seoTitle,
        metaDescription: fromSource.metaDescription,
        slug: fromSource.slug,
        excerpt: fromSource.excerpt,
        lead: fromSource.lead,
        sections: fromSource.sections,
        keyTakeaways: fromSource.keyTakeaways,
        faq: fromSource.faq,
        whatNext: fromSource.whatNext,
        tags: fromSource.tags,
        keywords: fromSource.keywords,
        category: fromSource.category,
      }
    : fallbackDraft(item, category);

  if (!draftIsPublishable(sourceDraft)) {
    throw new SkipStoryError("thin");
  }

  const facts = item.facts?.length ? item.facts : await extractFacts(item);
  const snippets = [item.description, ...(item.extra_snippets || []), ...facts]
    .filter(Boolean)
    .map((snippet, index) => `${index + 1}. ${snippet}`)
    .join("\n");

  const prompt = `Write an original ${category} news briefing from these facts. Do not plagiarize.

Source outlet: ${outlet}
Source URL: ${item.url}
Headline: ${item.title}
Published: ${item.publishedAt || item.page_age || item.age || "unknown"}
Confirmed facts:
${facts.join("\n") || "(none extracted)"}
Source paragraphs:
${snippets || "(no extra snippets)"}

Allowed categories: ${CATEGORIES.map((entry) => entry.slug).join(", ")}

Return JSON with:
- title: full news headline, keep the complete wording (up to ~120 characters), primary keyword first — never mid-word truncate
- seoTitle: 50-60 characters for search snippets only
- metaDescription: 145-160 characters, include the keyword and a reason to click
- slug: kebab-case, keyword rich, no stop words if possible
- excerpt: 1-2 sentences
- lead: opening paragraph answering who, what, when, where, why
- sections: 4-6 objects {heading, body}. Headings are H2 search queries. Each body is 90-160 words. Total article 700-1200 words.
- keyTakeaways: 4 short bullets
- faq: 3 objects {question, answer}
- whatNext: 40-80 words, forward looking
- tags: 4-6
- keywords: 3-6
- category: one allowed slug

Rules:
- Original wording only — paraphrase the source paragraphs
- Keep every hard fact (numbers, names, places, prices, quotes)
- Neutral, factual, current
- Write as YuToday staff. Never mention AI, bots, models, automation, or the publishing stack
- No invented quotes, numbers, or unnamed officials
- Mention ${outlet} as the originating report once`;

  let draft = sourceDraft;

  try {
    const raw = await completeMistral(prompt);
    if (raw) {
      const polished = parseDraft(raw, sourceDraft || titleShell(item, category));
      if (draftIsPublishable(polished)) draft = polished;
    }
  } catch (error) {
    console.error("Desk rewrite failed, using source briefing:", error);
  }

  if (!draft || !draftIsPublishable(draft)) {
    throw new SkipStoryError("thin");
  }

  const bodyText = [
    draft.lead,
    ...draft.sections.map((section) => `${section.heading} ${section.body}`),
    draft.whatNext,
    ...draft.keyTakeaways,
    ...draft.faq.map((itemFaq) => `${itemFaq.question} ${itemFaq.answer}`),
  ].join(" ");

  return {
    slug: draft.slug || sourceDraft?.slug || slugify(draft.title),
    title: cleanHeadline(draft.title),
    seoTitle: clampText(cleanHeadline(draft.seoTitle || draft.title), 60),
    metaDescription: cleanNewsText(draft.metaDescription),
    excerpt: cleanNewsText(draft.excerpt),
    lead: cleanNewsText(draft.lead),
    sections: draft.sections.map((section) => ({
      heading: cleanNewsText(section.heading),
      body: cleanNewsText(section.body),
    })),
    keyTakeaways: draft.keyTakeaways.map((item) => cleanNewsText(item)).filter(Boolean),
    faq: draft.faq.map((item) => ({
      question: cleanNewsText(item.question),
      answer: cleanNewsText(item.answer),
    })),
    whatNext: cleanNewsText(draft.whatNext),
    category: draft.category,
    region,
    tags: draft.tags.map((tag) => slugify(tag)).filter(Boolean),
    keywords: draft.keywords,
    thumbnail: clearThumbnail(item.thumbnail?.src, item.thumbnail?.original),
    images: (item.images || []).map((url) => clearThumbnail(url)).filter(Boolean).slice(0, 5),
    video: item.video,
    sourceUrl: item.url,
    sourceName: outlet,
    publishedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    readTimeMinutes: estimateReadMinutes(bodyText),
    writtenBy: "desk",
  };
}
