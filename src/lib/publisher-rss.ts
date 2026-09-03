import { PUBLISHER_FEEDS } from "./publishers";
import { fetchRssItems, mapLimit } from "./rss";
import type { DiscoveredNewsItem } from "./types";

export async function discoverPublisherRss() {
  const errors: string[] = [];
  const batches = await mapLimit(PUBLISHER_FEEDS, 12, async (feed) => {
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
    feeds: PUBLISHER_FEEDS.map((feed) => feed.name),
  };
}
