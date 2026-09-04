import { CATEGORIES, isCategorySlug } from "./categories";
import { isNearDuplicateTitle } from "./dedupe";
import { pickClusterLead } from "./thumbnail";
import type { Article, ArticleFaq, ArticleSection, DiscoveredNewsItem } from "./types";
import { clearThumbnail } from "./media";
import {
  clampText,
  cleanHeadline,
  cleanNewsText,
  estimateReadMinutes,
  hostnameFromUrl,
  slugify,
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
  return item.sourceName || hostnameFromUrl(item.url);
}

const CATEGORY_RULES: [string, string[]][] = [
  ["sports", ["nfl", "nba", "mlb", "soccer", "football", "tennis", "olympics", "match"]],
  ["politics", ["election", "president", "congress", "senate", "white house", "governor", "vote"]],
  ["business", ["stock", "market", "economy", "fed", "inflation", "shares", "earnings"]],
  ["technology", ["apple", "google", "microsoft", "app", "chip", "software", "cyber"]],
  ["science", ["nasa", "space", "study", "researchers", "scientists"]],
  ["health", ["hospital", "vaccine", "cdc", "outbreak", "doctor", "medical"]],
  ["entertainment", ["movie", "oscar", "netflix", "celebrity", "album", "actor"]],
  ["climate", ["climate", "hurricane", "wildfire", "flood", "emissions"]],
];

export function inferCategoryFallback(item: DiscoveredNewsItem) {
  if (item.categoryHint && isCategorySlug(item.categoryHint)) return item.categoryHint;
  const text = `${item.title} ${item.description || ""}`.toLowerCase();
  for (const [slug, words] of CATEGORY_RULES) {
    if (words.some((word) => text.includes(word))) return slug;
  }
  return "world";
}

function fallbackDraft(item: DiscoveredNewsItem, category: string): DeskDraft {
  const title = clampText(item.title.replace(/\s+\|\s+.+$/, ""), 70);
  const snippets = [item.description, ...(item.extra_snippets || [])]
    .filter(Boolean)
    .join(" ");
  const outlet = sourceName(item);
  const lead = item.description
    ? `${clampText(item.description, 240)} ${outlet} first reported the story. This YuToday briefing gathers the confirmed facts, what changed, and what to watch next.`
    : `${title}: details are still coming in. This YuToday briefing covers the confirmed facts from ${outlet} and will be updated as more is verified.`;

  const context =
    snippets ||
    "Officials, companies, and independent outlets are still publishing details. This page will be refreshed as the story develops.";

  return {
    title,
    seoTitle: clampText(`${title} | Latest Updates`, 60),
    metaDescription: clampText(
      `${lead} Read the latest ${category} briefing, key takeaways, and what happens next.`,
      158,
    ),
    slug: slugify(title),
    excerpt: clampText(lead, 220),
    lead,
    sections: [
      {
        heading: "What we know so far",
        body: context,
      },
      {
        heading: "Why this story matters",
        body: `This ${category} story is being watched because it can affect readers, markets, or public policy in the hours after it breaks. ${outlet} was among the first outlets to surface the report. YuToday writes an original briefing around the confirmed facts instead of reprinting another outlet’s article.`,
      },
      {
        heading: "The latest reporting",
        body: snippets
          ? `Reported context includes the following: ${snippets}`
          : "Additional on-the-record detail was limited when this briefing was published. Check back for the next desk update.",
      },
      {
        heading: "How YuToday is covering it",
        body: "The newsroom gathers the confirmed facts, writes a structured briefing with takeaways and common questions, and credits the originating outlet. That keeps the page useful for readers who want the story in one place.",
      },
    ],
    keyTakeaways: [
      `${title} is among the latest ${category} stories in circulation.`,
      `Original reporting is credited to ${outlet}.`,
      "YuToday publishes an original briefing rather than a syndicated reprint.",
    ],
    faq: [
      {
        question: `What is the latest update on ${title}?`,
        answer: lead,
      },
      {
        question: "Where did this news come from?",
        answer: `The first report we used was published by ${outlet}.`,
      },
    ],
    whatNext:
      "Watch for official statements, follow-up data, and confirmation from a second independent outlet. YuToday will refresh this briefing when new facts appear.",
    tags: [category, "breaking", outlet.toLowerCase().replace(/\s+/g, "-")],
    keywords: [title.split(" ").slice(0, 4).join(" "), `${category} news today`],
    category,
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
      sections: sections.length >= 3 ? sections : fallback.sections,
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

export async function writeArticleFromNews(
  item: DiscoveredNewsItem,
  category: string,
  region = "united-states",
): Promise<Omit<Article, "id" | "views">> {
  const fallback = fallbackDraft(item, category);
  const outlet = sourceName(item);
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
Snippets:
${snippets || "(no extra snippets)"}

Allowed categories: ${CATEGORIES.map((entry) => entry.slug).join(", ")}

Return JSON with:
- title: punchy news headline, 50-70 characters, primary keyword first
- seoTitle: 50-60 characters, include a qualifier like Today, Latest, or Update
- metaDescription: 145-160 characters, include the keyword and a reason to click
- slug: kebab-case, keyword rich, no stop words if possible
- excerpt: 1-2 sentences
- lead: opening paragraph answering who, what, when, where, why
- sections: 4-6 objects {heading, body}. Headings are H2 search queries. Each body is 90-160 words. Total article 900-1300 words.
- keyTakeaways: 4 short bullets
- faq: 4 objects {question, answer} targeting People Also Ask
- whatNext: 60-100 words, forward looking
- tags: 4-6
- keywords: 3-6
- category: one allowed slug

Rules:
- Original wording only
- Neutral, factual, current
- Write as YuToday staff. Never mention AI, bots, models, automation, or the publishing stack
- First 100 words must include the primary keyword
- No invented quotes, numbers, or unnamed officials
- If a fact is missing, say it is unconfirmed
- Mention ${outlet} as the originating report once`;

  let draft = fallback;

  try {
    const raw = await completeMistral(
      process.env.VERCEL
        ? `Write an original ${category} news briefing. Do not copy the source.

Outlet: ${outlet}
URL: ${item.url}
Headline: ${item.title}
Facts:
${facts.join("\n") || snippets || "(headline only)"}

Return JSON:
title (50-70 chars, unique, not a paste of the source headline),
seoTitle (50-60 chars, include Latest or Update),
metaDescription (145-160 chars),
slug, excerpt, lead (who/what/when/where/why),
sections: 4 objects {heading, body} 80-140 words each,
keyTakeaways: 4, faq: 4 {question, answer}, whatNext,
tags: 5, keywords: 5, category: one of ${CATEGORIES.map((entry) => entry.slug).join(", ")}

Original wording. Credit ${outlet} once. No invented quotes or numbers.`
        : prompt,
    );
    if (raw) draft = parseDraft(raw, fallback);
  } catch (error) {
    console.error("Desk rewrite failed, using fallback compiler:", error);
  }

  const bodyText = [
    draft.lead,
    ...draft.sections.map((section) => `${section.heading} ${section.body}`),
    draft.whatNext,
    ...draft.keyTakeaways,
    ...draft.faq.map((itemFaq) => `${itemFaq.question} ${itemFaq.answer}`),
  ].join(" ");

  return {
    slug: draft.slug || fallback.slug,
    title: cleanHeadline(draft.title),
    seoTitle: cleanHeadline(draft.seoTitle),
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
