import { createServer, type IncomingMessage, type ServerResponse } from "http";
import {
  getArticleFromPg,
  listArticlesFromPg,
  listFeedFromPg,
  upsertEstablishedArticle,
  withPg,
} from "../src/lib/pg";
import type { Article } from "../src/lib/types";

const PORT = Number(process.env.NEWS_API_PORT || 8787);
const BIND = process.env.NEWS_API_BIND || "127.0.0.1";
const SECRET = process.env.NEWS_API_SECRET || "";
const CATALOG_TTL_MS = 30_000;

let catalog: ReturnType<typeof toCatalog>[] = [];
let catalogAt = 0;

function toCatalog(article: Article) {
  return {
    slug: article.slug,
    title: article.title,
    seoTitle: article.seoTitle,
    metaDescription: article.metaDescription,
    excerpt: article.excerpt,
    lead: article.lead,
    category: article.category,
    region: article.region,
    tags: article.tags,
    keywords: article.keywords,
    thumbnail: article.thumbnail,
    sourceUrl: article.sourceUrl,
    sourceName: article.sourceName,
    publishedAt: article.publishedAt,
    updatedAt: article.updatedAt,
    readTimeMinutes: article.readTimeMinutes,
    views: article.views,
    onDemand: Boolean(article.onDemand),
  };
}

function send(res: ServerResponse, status: number, body: unknown) {
  const json = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": status === 200 ? "public, s-maxage=30, stale-while-revalidate=60" : "no-store",
  });
  res.end(json);
}

function authorized(req: IncomingMessage) {
  if (!SECRET) return false;
  const header = req.headers.authorization || "";
  return header === `Bearer ${SECRET}`;
}

async function readJson(req: IncomingMessage) {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.from(chunk));
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

async function loadCatalog(force = false) {
  if (!force && catalog.length && Date.now() - catalogAt < CATALOG_TTL_MS) return catalog;
  const articles = await withPg((client) => listArticlesFromPg(client));
  catalog = articles.map(toCatalog);
  catalogAt = Date.now();
  return catalog;
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host || "127.0.0.1"}`);
    if (req.method === "GET" && url.pathname === "/health") {
      send(res, 200, { ok: true, articles: catalog.length });
      return;
    }
    if (!authorized(req)) {
      send(res, 401, { error: "unauthorized" });
      return;
    }
    if (req.method === "GET" && url.pathname === "/v1/feed") {
      const feed = await withPg((client) =>
        listFeedFromPg(client, {
          page: Number(url.searchParams.get("page") || "1"),
          limit: Number(url.searchParams.get("limit") || "24"),
          category: url.searchParams.get("category") || undefined,
          region: url.searchParams.get("region") || undefined,
        }),
      );
      send(res, 200, feed);
      return;
    }
    if (req.method === "GET" && url.pathname === "/v1/catalog") {
      send(res, 200, { articles: await loadCatalog(url.searchParams.get("fresh") === "1") });
      return;
    }
    if (req.method === "POST" && url.pathname === "/v1/articles") {
      const article = (await readJson(req)) as Article;
      if (!article?.slug || !article.sourceUrl) {
        send(res, 400, { error: "invalid article" });
        return;
      }
      await withPg((client) => upsertEstablishedArticle(client, article));
      catalogAt = 0;
      send(res, 200, { ok: true, slug: article.slug });
      return;
    }
    if (req.method === "POST" && url.pathname === "/v1/restore-public") {
      const updated = await withPg(async (client) => {
        const result = await client.query<{ n: string }>(
          `WITH restored AS (
             UPDATE articles
             SET visibility = 'public', updated_at = NOW()
             WHERE visibility = 'on_demand' AND status = 'published'
               AND title NOT ILIKE '%quiz%'
               AND title NOT ILIKE '%crossword%'
               AND title NOT ILIKE '%sudoku%'
               AND title NOT ILIKE '%horoscope%'
             RETURNING 1
           )
           SELECT count(*)::text AS n FROM restored`,
        );
        return Number(result.rows[0]?.n || 0);
      });
      catalogAt = 0;
      send(res, 200, { ok: true, restored: updated });
      return;
    }
    if (req.method === "POST" && url.pathname === "/v1/withdraw-except") {
      const body = (await readJson(req)) as { slugs?: string[] };
      const slugs = Array.isArray(body.slugs) ? body.slugs.filter(Boolean) : [];
      if (!slugs.length) {
        send(res, 400, { error: "slugs required" });
        return;
      }
      const updated = await withPg(async (client) => {
        const result = await client.query<{ n: string }>(
          `WITH withdrawn AS (
             UPDATE articles
             SET status = 'withdrawn', updated_at = NOW()
             WHERE status = 'published'
               AND NOT (slug = ANY($1::text[]))
             RETURNING 1
           )
           SELECT count(*)::text AS n FROM withdrawn`,
          [slugs],
        );
        return Number(result.rows[0]?.n || 0);
      });
      catalogAt = 0;
      send(res, 200, { ok: true, withdrawn: updated, kept: slugs.length });
      return;
    }
    const articleMatch = url.pathname.match(/^\/v1\/articles\/([^/]+)$/);
    if (req.method === "GET" && articleMatch) {
      const slug = decodeURIComponent(articleMatch[1]);
      const article = await withPg((client) => getArticleFromPg(client, slug));
      if (!article) {
        send(res, 404, { error: "not found" });
        return;
      }
      send(res, 200, { article });
      return;
    }
    send(res, 404, { error: "not found" });
  } catch (error) {
    console.error("[news-api]", error);
    send(res, 500, { error: "server error" });
  }
});

server.listen(PORT, BIND, () => {
  console.log(`news-api listening on ${BIND}:${PORT}`);
});
