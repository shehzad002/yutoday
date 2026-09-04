import { CATEGORIES } from "./categories";
import { REGION_EXTRA, REGIONS } from "./regions";
import { mergeDiscovered } from "./news";
import { fetchRssItems, mapLimit } from "./rss";
import type { DiscoveredNewsItem } from "./types";

const TOPIC_BY_CATEGORY: Record<string, string> = {
  world: "WORLD",
  politics: "NATION",
  business: "BUSINESS",
  technology: "TECHNOLOGY",
  science: "SCIENCE",
  health: "HEALTH",
  sports: "SPORTS",
  entertainment: "ENTERTAINMENT",
};

function uniqueCountries() {
  return [...new Set([...REGIONS.map((region) => region.country), ...REGION_EXTRA.map((entry) => entry.country)])];
}

function ceid(country: string) {
  return `${country}:en`;
}

function googleRss(path: string, country: string) {
  const url = new URL(`https://news.google.com/rss${path}`);
  url.searchParams.set("hl", `en-${country}`);
  url.searchParams.set("gl", country);
  url.searchParams.set("ceid", ceid(country));
  return url.toString();
}

export function googleNewsTopUrl(country: string) {
  return googleRss("", country);
}

export function googleNewsTopicUrl(topic: string, country: string) {
  return googleRss(`/headlines/section/topic/${topic}`, country);
}

export function googleNewsSearchUrl(query: string, country: string, window = "1d") {
  const url = new URL("https://news.google.com/rss/search");
  url.searchParams.set("q", window ? `${query} when:${window}` : query);
  url.searchParams.set("hl", `en-${country}`);
  url.searchParams.set("gl", country);
  url.searchParams.set("ceid", ceid(country));
  return url.toString();
}

export async function discoverQueryNews(query: string) {
  const jobs = [
    { url: googleNewsSearchUrl(query, "US", ""), country: "US" },
    { url: googleNewsSearchUrl(query, "GB", ""), country: "GB" },
  ];
  const batches = await mapLimit(jobs, 2, async (job) => {
    try {
      return toDiscovered(await fetchRssItems(job.url, "Google News"), job.country);
    } catch {
      return [] as DiscoveredNewsItem[];
    }
  });
  return mergeDiscovered(batches);
}

function toDiscovered(
  items: Awaited<ReturnType<typeof fetchRssItems>>,
  country: string,
  categoryHint?: string,
): DiscoveredNewsItem[] {
  return items.map((item) => ({
    title: item.title,
    url: item.url,
    description: item.description,
    sourceName: item.sourceName,
    publishedAt: item.publishedAt,
    thumbnail: item.thumbnail ? { src: item.thumbnail } : undefined,
    discovery: "google-rss" as const,
    country,
    categoryHint,
  }));
}

export async function discoverGoogleNews(options?: { categories?: string[] }) {
  const countries = process.env.VERCEL ? ["US", "GB", "IN", "AU"] : uniqueCountries();
  const topicCats = options?.categories?.length
    ? CATEGORIES.filter((category) => options.categories?.includes(category.slug))
    : CATEGORIES;
  const searchDesks = process.env.VERCEL ? ["US"] : ["US", "GB", "IN", "AU"];

  const jobs: { url: string; country: string; hint?: string }[] = [];
  for (const country of countries) {
    jobs.push({ url: googleNewsTopUrl(country), country });
  }
  for (const country of searchDesks) {
    for (const category of topicCats) {
      const topic = TOPIC_BY_CATEGORY[category.slug];
      if (topic) jobs.push({ url: googleNewsTopicUrl(topic, country), country, hint: category.slug });
      if (!process.env.VERCEL) {
        jobs.push({
          url: googleNewsSearchUrl(category.queries[0] || category.label, country),
          country,
          hint: category.slug,
        });
      }
    }
  }
  jobs.push({ url: googleNewsSearchUrl("breaking news", "US"), country: "US" });
  if (!process.env.VERCEL) {
    jobs.push({ url: googleNewsSearchUrl("trending", "US"), country: "US" });
    jobs.push({ url: googleNewsSearchUrl("climate change", "US"), country: "US", hint: "climate" });
  }

  const errors: string[] = [];
  const batches = await mapLimit(jobs, 14, async (job) => {
    try {
      return await toDiscovered(await fetchRssItems(job.url, "Google News"), job.country, job.hint);
    } catch (error) {
      errors.push(error instanceof Error ? error.message : "Google News failed");
      return [] as DiscoveredNewsItem[];
    }
  });

  return {
    items: batches.flat(),
    errors,
    country: "ALL",
    category: "all",
  };
}
