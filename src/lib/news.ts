import type { DiscoveredNewsItem, NewsDiscoverySource } from "./types";

export function newsTimestamp(item: Pick<DiscoveredNewsItem, "publishedAt" | "page_age" | "age">) {
  if (item.publishedAt) {
    const parsed = Date.parse(item.publishedAt);
    if (!Number.isNaN(parsed)) return parsed;
  }
  if (item.page_age) {
    const parsed = Date.parse(item.page_age);
    if (!Number.isNaN(parsed)) return parsed;
  }
  if (item.age) {
    const match = item.age.match(/(\d+)\s*(minute|hour|day)/i);
    if (match) {
      const amount = Number(match[1]);
      const unit = match[2].toLowerCase();
      const ms = unit.startsWith("minute")
        ? 60_000
        : unit.startsWith("hour")
          ? 3_600_000
          : 86_400_000;
      return Date.now() - amount * ms;
    }
  }
  return 0;
}

export function isFreshEnough(
  item: Pick<DiscoveredNewsItem, "publishedAt" | "page_age" | "age">,
  maxHours = 24,
) {
  const stamp = newsTimestamp(item);
  if (!stamp) return true;
  return Date.now() - stamp <= maxHours * 3_600_000;
}

export function mergeDiscovered(batches: DiscoveredNewsItem[][]) {
  const seen = new Set<string>();
  const merged: DiscoveredNewsItem[] = [];
  for (const batch of batches) {
    for (const item of batch) {
      const key = item.url.trim().toLowerCase();
      if (!item.title || !item.url || seen.has(key)) continue;
      seen.add(key);
      merged.push(item);
    }
  }
  return merged.sort((a, b) => newsTimestamp(b) - newsTimestamp(a));
}

export function countBySource(items: DiscoveredNewsItem[]) {
  const counts: Record<NewsDiscoverySource, number> = {
    "google-rss": 0,
    "publisher-rss": 0,
    gdelt: 0,
  };
  for (const item of items) counts[item.discovery] += 1;
  return counts;
}
