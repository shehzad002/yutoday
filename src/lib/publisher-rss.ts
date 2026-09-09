import { PUBLISHER_FEEDS } from "./publishers";
import { fetchRssItems, mapLimit } from "./rss";
import type { DiscoveredNewsItem } from "./types";

function feedsForThisRun() {
  // Local / V2 dry-runs need the full publisher set; Vercel cron may shard.
  if (!process.env.VERCEL || process.env.V2_DRY_RUN === "true" || process.env.V2_FULL_PUBLISHER_FEEDS === "true") {
    return PUBLISHER_FEEDS;
  }
  const size = 20;
  const start = (Math.floor(Date.now() / 600_000) % Math.ceil(PUBLISHER_FEEDS.length / size)) * size;
  return PUBLISHER_FEEDS.slice(start, start + size);
}

export async function discoverPublisherRss() {
  const errors: string[] = [];
  const feeds = feedsForThisRun();
  const batches = await mapLimit(feeds, 12, async (feed) => {
    try {
      const items = await fetchRssItems(feed.url, feed.name);
      return items.slice(0, 25).map(
        (item): DiscoveredNewsItem => ({
          title: item.title,
          url: item.url,
          description: item.description,
          sourceName: item.sourceName || feed.name,
          publishedAt: item.publishedAt,
          thumbnail: item.thumbnail ? { src: item.thumbnail } : undefined,
          discovery: "publisher-rss",
          country: feed.country,
          categoryHint: feed.category,
        }),
      );
    } catch (error) {
      errors.push(
        `${feed.name}: ${error instanceof Error ? error.message : "publisher RSS failed"}`,
      );
      return [] as DiscoveredNewsItem[];
    }
  });

  return {
    items: batches.flat(),
    errors,
    feeds: feeds.map((feed) => feed.name),
  };
}
