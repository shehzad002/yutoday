import { Client } from "pg";
import type { Article } from "./types";

export function databaseUrl() {
  const url = process.env.DATABASE_URL || "";
  if (!url) throw new Error("DATABASE_URL is missing");
  return url;
}

export async function withPg<T>(work: (client: Client) => Promise<T>) {
  const client = new Client({ connectionString: databaseUrl() });
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
}

export function articleToRow(article: Article) {
  return {
    id: article.id,
    slug: article.slug,
    title: article.title,
    seo_title: article.seoTitle || article.title,
    meta_description: article.metaDescription || article.excerpt || "",
    excerpt: article.excerpt || "",
    lead: article.lead || article.excerpt || "",
    what_next: article.whatNext || "",
    category: article.category || "world",
    region: article.region || "",
    thumbnail: article.thumbnail || "",
    images: article.images || [],
    video_provider: article.video?.provider || null,
    video_id: article.video?.id || null,
    video_url: article.video?.url || null,
    source_url: article.sourceUrl,
    source_name: article.sourceName || "",
    status: "published" as const,
    visibility: article.onDemand ? "on_demand" : "public",
    written_by: article.writtenBy === "ai" ? "desk" : article.writtenBy || "desk",
    published_at: article.publishedAt,
    updated_at: article.updatedAt || article.publishedAt,
    read_time_minutes: article.readTimeMinutes || 4,
    views: article.views || 0,
    sections: article.sections || [],
    takeaways: article.keyTakeaways || [],
    faq: article.faq || [],
    tags: article.tags || [],
    keywords: article.keywords || [],
  };
}

export async function upsertEstablishedArticle(client: Client, article: Article) {
  if (!article.slug || !article.sourceUrl) return false;
  const row = articleToRow(article);
  const existing = await client.query<{ id: string; slug: string }>(
    `SELECT id, slug FROM articles WHERE slug = $1 OR source_url = $2 LIMIT 1`,
    [row.slug, row.source_url],
  );
  if (existing.rows[0] && existing.rows[0].slug !== row.slug) {
    return false;
  }
  if (existing.rows[0]) row.id = existing.rows[0].id;

  await client.query("BEGIN");
  try {
    await client.query(
      `INSERT INTO articles (
        id, slug, title, seo_title, meta_description, excerpt, lead, what_next,
        category, region, thumbnail, images, video_provider, video_id, video_url,
        source_url, source_name, status, visibility, written_by,
        published_at, updated_at, read_time_minutes, views
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,
        $9,$10,$11,$12,$13,$14,$15,
        $16,$17,$18,$19,$20,
        $21,$22,$23,$24
      )
      ON CONFLICT (slug) DO UPDATE SET
        title = EXCLUDED.title,
        seo_title = EXCLUDED.seo_title,
        meta_description = EXCLUDED.meta_description,
        excerpt = EXCLUDED.excerpt,
        lead = EXCLUDED.lead,
        what_next = EXCLUDED.what_next,
        category = EXCLUDED.category,
        region = EXCLUDED.region,
        thumbnail = EXCLUDED.thumbnail,
        images = EXCLUDED.images,
        video_provider = EXCLUDED.video_provider,
        video_id = EXCLUDED.video_id,
        video_url = EXCLUDED.video_url,
        source_url = EXCLUDED.source_url,
        source_name = EXCLUDED.source_name,
        visibility = EXCLUDED.visibility,
        written_by = EXCLUDED.written_by,
        published_at = EXCLUDED.published_at,
        updated_at = EXCLUDED.updated_at,
        read_time_minutes = EXCLUDED.read_time_minutes
      WHERE articles.status <> 'withdrawn'`,
      [
        row.id,
        row.slug,
        row.title,
        row.seo_title,
        row.meta_description,
        row.excerpt,
        row.lead,
        row.what_next,
        row.category,
        row.region,
        row.thumbnail,
        row.images,
        row.video_provider,
        row.video_id,
        row.video_url,
        row.source_url,
        row.source_name,
        row.status,
        row.visibility,
        row.written_by,
        row.published_at,
        row.updated_at,
        row.read_time_minutes,
        row.views,
      ],
    );

    await client.query("DELETE FROM article_sections WHERE article_id = $1", [row.id]);
    await client.query("DELETE FROM article_takeaways WHERE article_id = $1", [row.id]);
    await client.query("DELETE FROM article_faq WHERE article_id = $1", [row.id]);
    await client.query("DELETE FROM article_tags WHERE article_id = $1", [row.id]);
    await client.query("DELETE FROM article_keywords WHERE article_id = $1", [row.id]);

    if (row.sections.length) {
      await client.query(
        `INSERT INTO article_sections (article_id, position, heading, body)
         SELECT $1, x.pos, x.heading, x.body
         FROM unnest($2::int[], $3::text[], $4::text[]) AS x(pos, heading, body)`,
        [
          row.id,
          row.sections.map((_, index) => index),
          row.sections.map((section) => section.heading || ""),
          row.sections.map((section) => section.body || ""),
        ],
      );
    }
    if (row.takeaways.length) {
      await client.query(
        `INSERT INTO article_takeaways (article_id, position, body)
         SELECT $1, x.pos, x.body
         FROM unnest($2::int[], $3::text[]) AS x(pos, body)`,
        [row.id, row.takeaways.map((_, index) => index), row.takeaways],
      );
    }
    if (row.faq.length) {
      await client.query(
        `INSERT INTO article_faq (article_id, position, question, answer)
         SELECT $1, x.pos, x.question, x.answer
         FROM unnest($2::int[], $3::text[], $4::text[]) AS x(pos, question, answer)`,
        [
          row.id,
          row.faq.map((_, index) => index),
          row.faq.map((item) => item.question || ""),
          row.faq.map((item) => item.answer || ""),
        ],
      );
    }
    const tags = row.tags.filter(Boolean);
    if (tags.length) {
      await client.query(
        `INSERT INTO article_tags (article_id, tag)
         SELECT $1, x.tag FROM unnest($2::text[]) AS x(tag)
         ON CONFLICT DO NOTHING`,
        [row.id, tags],
      );
    }
    const keywords = row.keywords.filter(Boolean);
    if (keywords.length) {
      await client.query(
        `INSERT INTO article_keywords (article_id, keyword)
         SELECT $1, x.keyword FROM unnest($2::text[]) AS x(keyword)
         ON CONFLICT DO NOTHING`,
        [row.id, keywords],
      );
    }

    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}

type ArticleRow = {
  id: string;
  slug: string;
  title: string;
  seo_title: string;
  meta_description: string;
  excerpt: string;
  lead: string;
  what_next: string;
  category: string;
  region: string;
  thumbnail: string;
  images: string[] | null;
  video_provider: "youtube" | "vimeo" | null;
  video_id: string | null;
  video_url: string | null;
  source_url: string;
  source_name: string;
  visibility: string;
  written_by: "ai" | "desk";
  published_at: Date | string;
  updated_at: Date | string;
  read_time_minutes: number;
  views: number;
  tags: string[] | null;
  keywords: string[] | null;
};

function toIso(value: Date | string) {
  return value instanceof Date ? value.toISOString() : value;
}

function rowToArticle(row: ArticleRow, extra?: Partial<Article>): Article {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    seoTitle: row.seo_title || row.title,
    metaDescription: row.meta_description || row.excerpt,
    excerpt: row.excerpt,
    lead: row.lead || row.excerpt,
    sections: extra?.sections || [],
    keyTakeaways: extra?.keyTakeaways || [],
    faq: extra?.faq || [],
    whatNext: row.what_next || "",
    category: row.category,
    region: row.region,
    tags: row.tags || extra?.tags || [],
    keywords: row.keywords || extra?.keywords || [],
    thumbnail: row.thumbnail || "",
    images: row.images || [],
    video:
      row.video_provider && row.video_id && row.video_url
        ? { provider: row.video_provider, id: row.video_id, url: row.video_url }
        : undefined,
    sourceUrl: row.source_url,
    sourceName: row.source_name,
    publishedAt: toIso(row.published_at),
    updatedAt: toIso(row.updated_at),
    readTimeMinutes: row.read_time_minutes || 4,
    views: row.views || 0,
    onDemand: row.visibility === "on_demand",
    writtenBy: row.written_by === "ai" ? "desk" : row.written_by || "desk",
  };
}

export type FeedItem = {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  region: string;
  thumbnail: string;
  publishedAt: string;
  updatedAt: string;
  readTimeMinutes: number;
  views: number;
};

export async function listFeedFromPg(
  client: Client,
  opts: { page?: number; limit?: number; category?: string; region?: string },
) {
  const page = Math.max(1, opts.page || 1);
  const limit = Math.min(48, Math.max(1, opts.limit || 24));
  const offset = (page - 1) * limit;
  const conds = [
    "status = 'published'",
    // Keep demoted (on_demand) stories in the desk — pages stay online while repair enriches.
    "visibility IN ('public', 'on_demand')",
    "excerpt NOT ILIKE '%details are still coming in%'",
    "excerpt NOT ILIKE '%YuToday briefing covers the confirmed facts%'",
    "excerpt NOT ILIKE '%YuToday briefing gathers the confirmed facts%'",
    "excerpt NOT ILIKE '%See more headlines%'",
    "excerpt NOT ILIKE '%Stuff morning quiz%'",
    "excerpt NOT ILIKE '%first reported the story%'",
    "excerpt NOT ILIKE '%keeps the page useful%'",
    "lead NOT ILIKE '%details are still coming in%'",
    "lead NOT ILIKE '%YuToday briefing gathers the confirmed facts%'",
    "lead NOT ILIKE '%Stuff morning quiz%'",
    "lead NOT ILIKE '%first reported the story%'",
    "title NOT ILIKE '%quiz%'",
    "title NOT ILIKE '%crossword%'",
    "title NOT ILIKE '%sudoku%'",
    "title NOT ILIKE '%horoscope%'",
    "char_length(coalesce(excerpt, '')) >= 90",
  ];
  const params: unknown[] = [];
  if (!opts.category || opts.category === "world") {
    conds.push("title NOT ILIKE '%opens up about%'");
    conds.push("title NOT ILIKE '%This Morning''s%'");
    conds.push("title NOT ILIKE '%co-parenting%'");
    conds.push("title NOT ILIKE '%following split%'");
  }
  if (opts.category) {
    params.push(opts.category);
    conds.push(`category = $${params.length}`);
  }
  if (opts.region) {
    params.push(opts.region);
    conds.push(`region = $${params.length}`);
  }
  const where = conds.join(" AND ");
  const count = await client.query<{ n: string }>(
    `SELECT count(*)::text AS n FROM articles WHERE ${where}`,
    params,
  );
  const listParams = [...params, limit, offset];
  const rows = await client.query<{
    slug: string;
    title: string;
    excerpt: string;
    category: string;
    region: string;
    thumbnail: string;
    published_at: Date | string;
    updated_at: Date | string;
    read_time_minutes: number;
    views: number;
  }>(
    `SELECT slug, title, excerpt, category, region, thumbnail,
            published_at, updated_at, read_time_minutes, views
     FROM articles
     WHERE ${where}
     ORDER BY published_at DESC
     LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
    listParams,
  );
  const total = Number(count.rows[0]?.n || 0);
  return {
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit) || 1),
    articles: rows.rows.map((row) => ({
      slug: row.slug,
      title: row.title,
      excerpt: row.excerpt,
      category: row.category,
      region: row.region,
      thumbnail: row.thumbnail || "",
      publishedAt: toIso(row.published_at),
      updatedAt: toIso(row.updated_at),
      readTimeMinutes: row.read_time_minutes || 4,
      views: row.views || 0,
    })) satisfies FeedItem[],
  };
}

export async function listArticlesFromPg(client: Client): Promise<Article[]> {
  const result = await client.query<ArticleRow>(
    `SELECT a.*,
            coalesce(array_agg(DISTINCT t.tag) FILTER (WHERE t.tag IS NOT NULL), '{}') AS tags,
            coalesce(array_agg(DISTINCT k.keyword) FILTER (WHERE k.keyword IS NOT NULL), '{}') AS keywords
     FROM articles a
     LEFT JOIN article_tags t ON t.article_id = a.id
     LEFT JOIN article_keywords k ON k.article_id = a.id
     WHERE a.status = 'published'
     GROUP BY a.id
     ORDER BY a.published_at DESC`,
  );
  return result.rows.map((row) => rowToArticle(row));
}

export async function getArticleFromPg(client: Client, slug: string) {
  const result = await client.query<ArticleRow>(
    `SELECT a.*,
            coalesce(array_agg(DISTINCT t.tag) FILTER (WHERE t.tag IS NOT NULL), '{}') AS tags,
            coalesce(array_agg(DISTINCT k.keyword) FILTER (WHERE k.keyword IS NOT NULL), '{}') AS keywords
     FROM articles a
     LEFT JOIN article_tags t ON t.article_id = a.id
     LEFT JOIN article_keywords k ON k.article_id = a.id
     WHERE a.slug = $1 AND a.status <> 'withdrawn'
     GROUP BY a.id`,
    [slug],
  );
  const row = result.rows[0];
  if (!row) return undefined;
  const [sections, takeaways, faq] = await Promise.all([
    client.query<{ heading: string; body: string }>(
      `SELECT heading, body FROM article_sections WHERE article_id = $1 ORDER BY position`,
      [row.id],
    ),
    client.query<{ body: string }>(
      `SELECT body FROM article_takeaways WHERE article_id = $1 ORDER BY position`,
      [row.id],
    ),
    client.query<{ question: string; answer: string }>(
      `SELECT question, answer FROM article_faq WHERE article_id = $1 ORDER BY position`,
      [row.id],
    ),
  ]);
  return rowToArticle(row, {
    sections: sections.rows,
    keyTakeaways: takeaways.rows.map((item) => item.body),
    faq: faq.rows,
  });
}
