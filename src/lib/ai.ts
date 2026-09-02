import { CATEGORIES, isCategorySlug } from "./categories";
import type { Article, ArticleFaq, ArticleSection, BraveNewsResult } from "./types";
import { clearThumbnail } from "./media";
import {
  clampText,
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

function sourceName(item: BraveNewsResult) {
  return item.profile?.name || item.meta_url?.hostname || hostnameFromUrl(item.url);
}

function fallbackDraft(item: BraveNewsResult, category: string): DeskDraft {
  const title = clampText(item.title.replace(/\s+\|\s+.+$/, ""), 70);
  const snippets = [item.description, ...(item.extra_snippets || [])]
    .filter(Boolean)
    .join(" ");
  const outlet = sourceName(item);
  const lead = item.description
    ? `${item.description} This YuToday briefing is based on reporting first published by ${outlet}.`
    : `${title} is developing. YuToday is tracking the publicly reported facts and will update this briefing as more detail is confirmed.`;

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

async function completeMistral(prompt: string) {
  const apiKey = process.env.MISTRAL_API_KEY;
  if (!apiKey) return null;

  const model = process.env.MISTRAL_MODEL || "mistral-small-latest";
  const response = await fetch("https://api.mistral.ai/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.3,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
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
      title: parsed.title?.trim() || fallback.title,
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

export async function writeArticleFromNews(
  item: BraveNewsResult,
  category: string,
  region = "united-states",
): Promise<Omit<Article, "id" | "views">> {
  const fallback = fallbackDraft(item, category);
  const outlet = sourceName(item);
  const snippets = [item.description, ...(item.extra_snippets || [])]
    .filter(Boolean)
    .map((snippet, index) => `${index + 1}. ${snippet}`)
    .join("\n");

  const prompt = `Write an original ${category} news briefing from these facts. Do not plagiarize.

Source outlet: ${outlet}
Source URL: ${item.url}
Headline: ${item.title}
Age: ${item.age || "unknown"}
Published: ${item.page_age || "unknown"}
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
    const raw = await completeMistral(prompt);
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
    title: draft.title,
    seoTitle: draft.seoTitle,
    metaDescription: draft.metaDescription,
    excerpt: draft.excerpt,
    lead: draft.lead,
    sections: draft.sections,
    keyTakeaways: draft.keyTakeaways,
    faq: draft.faq,
    whatNext: draft.whatNext,
    category: draft.category,
    region,
    tags: draft.tags.map((tag) => slugify(tag)).filter(Boolean),
    keywords: draft.keywords,
    thumbnail: clearThumbnail(item.thumbnail?.src, item.thumbnail?.original),
    sourceUrl: item.url,
    sourceName: outlet,
    publishedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    readTimeMinutes: estimateReadMinutes(bodyText),
    writtenBy: "desk",
  };
}
