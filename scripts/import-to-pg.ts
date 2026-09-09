import { get, list } from "@vercel/blob";
import { existsSync, readFileSync, readdirSync } from "fs";
import path from "path";
import { upsertEstablishedArticle, withPg } from "../src/lib/pg";
import type { Article } from "../src/lib/types";

function loadEnv() {
  for (const file of [".env.local", ".env", "deploy/vultr/.env"]) {
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (!match || process.env[match[1]]) continue;
      process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, "").trim();
    }
  }
}

function readLocalArticles() {
  const dir = path.join(process.cwd(), "content", "articles");
  if (!existsSync(dir)) return [] as Article[];
  return readdirSync(dir)
    .filter((name) => name.endsWith(".json"))
    .map((file) => {
      try {
        return JSON.parse(readFileSync(path.join(dir, file), "utf8")) as Article;
      } catch {
        return null;
      }
    })
    .filter((article): article is Article => Boolean(article?.slug && article.sourceUrl));
}

async function streamToText(stream: AsyncIterable<Uint8Array | string>) {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks).toString("utf8");
}

async function importOne(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  client: any,
  article: Article,
  stats: { saved: number; skipped: number },
) {
  try {
    const ok = await upsertEstablishedArticle(client, article);
    if (ok) stats.saved += 1;
    else stats.skipped += 1;
  } catch (error) {
    stats.skipped += 1;
    console.warn("[import] failed", article.slug, error);
  }
  if (stats.saved && stats.saved % 200 === 0) {
    console.log(`Imported ${stats.saved}…`);
  }
}

async function importFromBlob(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  client: any,
  have: Set<string>,
  stats: { saved: number; skipped: number },
) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    console.log("No BLOB_READ_WRITE_TOKEN; skipping Blob extras.");
    return;
  }
  let cursor: string | undefined;
  let seen = 0;
  do {
    const page = await list({ prefix: "articles/", cursor, limit: 1000 });
    for (const blob of page.blobs) {
      const slug = blob.pathname.replace(/^articles\//, "").replace(/\.json$/, "");
      seen += 1;
      if (!slug || have.has(slug)) continue;
      try {
        const result = await get(blob.pathname, { access: "private" });
        if (result?.statusCode !== 200) continue;
        const article = JSON.parse(await streamToText(result.stream)) as Article;
        if (!article?.slug || !article.sourceUrl) continue;
        have.add(article.slug);
        await importOne(client, article, stats);
      } catch (error) {
        console.warn("[import] blob skip", slug, error);
      }
      if (seen % 250 === 0) console.log(`Scanned ${seen} Blob objects…`);
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
}

async function main() {
  loadEnv();
  const local = readLocalArticles();
  console.log(`Local JSON: ${local.length}`);
  const have = new Set(local.map((article) => article.slug));
  const stats = { saved: 0, skipped: 0 };

  await withPg(async (client) => {
    for (const article of local) {
      await importOne(client, article, stats);
    }
    console.log(`Local import done. saved=${stats.saved} skipped=${stats.skipped}`);
    await importFromBlob(client, have, stats);
    const count = await client.query(
      "SELECT count(*)::int AS n FROM articles WHERE status = 'published'",
    );
    console.log(
      `Finished. saved=${stats.saved} skipped=${stats.skipped} published_in_db=${count.rows[0].n}`,
    );
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
