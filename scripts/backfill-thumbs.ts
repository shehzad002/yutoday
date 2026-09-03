import { existsSync, readFileSync } from "fs";
import { clearThumbnail } from "../src/lib/media";
import { ensureArticles, listArticles, updateArticle } from "../src/lib/store";
import { enrichStories } from "../src/lib/thumbnail";

function loadEnv() {
  for (const file of [".env.local", ".env"]) {
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (!match || process.env[match[1]]) continue;
      process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, "").trim();
    }
  }
}

async function main() {
  loadEnv();
  await ensureArticles(true);
  const missing = listArticles()
    .filter((article) => !clearThumbnail(article.thumbnail))
    .slice(0, 24);
  console.log("missing thumbs", missing.map((article) => article.slug));
  const enriched = await enrichStories(
    missing.map((article) => ({
      title: article.title,
      url: article.sourceUrl,
      description: article.excerpt,
      sourceName: article.sourceName,
      discovery: "publisher-rss" as const,
    })),
  );
  for (const [index, article] of missing.entries()) {
    const image = enriched[index]?.thumbnail?.src || "";
    const url = enriched[index]?.url || article.sourceUrl;
    console.log(article.slug, image || "(no image)", url);
    if (image || url !== article.sourceUrl) {
      await updateArticle(article.slug, {
        thumbnail: image || article.thumbnail,
        sourceUrl: url,
      });
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
