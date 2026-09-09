/**
 * Pre-research candidate gathering only. Does not extract, validate same-event,
 * or treat wire republications as independent.
 */
import { classifySourceTier } from "./sources";
import { bingNewsSearch, buildSpineSearchQueries } from "./source-retrieval";
import { buildEventSpine } from "./same-event";
import { sourceFamily } from "./syndication";
import type { V2Cluster, V2SourceRef } from "./types";

const WRAPPER = /news\.google\.|news\.yahoo\.|msn\.com|apple\.news/i;

function familyKey(url: string, name: string) {
  const fam = sourceFamily(url, name);
  if (fam === "google_news_unknown" || fam === "yahoo" || fam === "msn") return `url:${url}`;
  return fam;
}

export async function gatherSourceCandidates(cluster: V2Cluster, target = 5): Promise<V2Cluster> {
  const cap = Math.max(3, Math.min(target, 5));
  const sources: V2SourceRef[] = [...cluster.sources];
  const seenUrl = new Set(sources.map((s) => s.url.replace(/\/+$/, "").toLowerCase()));
  const seenFam = new Set(sources.map((s) => familyKey(s.url, s.name)));

  if (sources.length >= cap) {
    return { ...cluster, sources: sources.slice(0, cap) };
  }

  const spine = buildEventSpine({
    title: cluster.title,
    text: sources.map((s) => `${s.title || ""} ${s.description || ""}`).join(" ").slice(0, 1500),
    categoryHint: cluster.categoryHint,
  });
  const built = buildSpineSearchQueries({ cluster, spine, maxQueries: 2 });
  const fallback = cluster.title.replace(/[-–|:].{0,80}$/, "").replace(/\s+/g, " ").trim();
  const queries = built.queries.length ? built.queries.slice(0, 2) : fallback.length >= 12 ? [fallback] : [];

  for (const query of queries) {
    if (sources.length >= cap) break;
    const hits = await bingNewsSearch(query, 8);
    for (const hit of hits) {
      if (sources.length >= cap) break;
      if (!hit.url || WRAPPER.test(hit.url)) continue;
      const key = hit.url.replace(/\/+$/, "").toLowerCase();
      if (seenUrl.has(key)) continue;
      const fam = familyKey(hit.url, hit.name);
      if (seenFam.has(fam) && sources.length >= 2) continue;
      const tier = classifySourceTier(hit.url, hit.name);
      if (tier === "LOW") continue;
      seenUrl.add(key);
      seenFam.add(fam);
      sources.push({
        url: hit.url,
        name: hit.name,
        tier,
        title: hit.title,
        description: hit.description,
      });
    }
  }

  return { ...cluster, sources: sources.slice(0, cap) };
}
