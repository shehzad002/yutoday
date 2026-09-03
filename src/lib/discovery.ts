import { CATEGORIES } from "./categories";
import { gdeltEnabled, googleNewsEnabled, publisherRssEnabled } from "./flags";
import { discoverGdeltGaps } from "./gdelt";
import { discoverGoogleNews } from "./google-news";
import { countBySource, mergeDiscovered } from "./news";
import { discoverPublisherRss } from "./publisher-rss";
import type { DiscoveredNewsItem } from "./types";

export type DiscoveryResult = {
  items: DiscoveredNewsItem[];
  errors: string[];
  counts: ReturnType<typeof countBySource>;
  notes: string[];
};

export async function discoverStories(options?: { categories?: string[] }): Promise<DiscoveryResult> {
  const errors: string[] = [];
  const notes: string[] = [];
  const batches: DiscoveredNewsItem[][] = [];
  console.log("[discover] starting Google News, publisher RSS, and GDELT");

  const [google, publishers] = await Promise.all([
    googleNewsEnabled()
      ? discoverGoogleNews({ categories: options?.categories })
      : Promise.resolve({ items: [] as DiscoveredNewsItem[], errors: [] as string[] }),
    publisherRssEnabled()
      ? discoverPublisherRss()
      : Promise.resolve({ items: [] as DiscoveredNewsItem[], errors: [] as string[], feeds: [] as string[] }),
  ]);

  if (googleNewsEnabled()) {
    batches.push(google.items);
    errors.push(...google.errors);
    notes.push(`Google News: ${google.items.length} items`);
  } else {
    notes.push("Google News: disabled");
  }

  if (publisherRssEnabled()) {
    batches.push(publishers.items);
    notes.push(
      `Publisher RSS: ${publishers.items.length} items from ${"feeds" in publishers ? publishers.feeds.length : 0} feeds`,
    );
    if ("errors" in publishers && publishers.errors.length) {
      notes.push(`Publisher RSS misses: ${publishers.errors.slice(0, 8).join("; ")}`);
    }
  } else {
    notes.push("Publisher RSS: disabled");
  }
  console.log("[discover]", notes.join(" | "));

  let items = mergeDiscovered(batches);

  if (gdeltEnabled() && !process.env.VERCEL) {
    const gdelt = await discoverGdeltGaps(new Set(items.map((item) => item.url)), 120);
    items = mergeDiscovered([items, gdelt.items]);
    errors.push(...gdelt.errors);
    notes.push(`GDELT: ${gdelt.items.length} extra items`);
    console.log("[discover] GDELT", gdelt.items.length);
  } else {
    notes.push("GDELT: disabled");
  }

  return { items, errors, counts: countBySource(items), notes };
}
