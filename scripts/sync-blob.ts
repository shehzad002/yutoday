import { existsSync, readFileSync, readdirSync } from "fs";
import path from "path";
import { persistArticleBlob } from "../src/lib/store";
import type { Article } from "../src/lib/types";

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
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    throw new Error("BLOB_READ_WRITE_TOKEN is missing");
  }
  const dir = path.join(process.cwd(), "content", "articles");
  const files = readdirSync(dir).filter((name) => name.endsWith(".json"));
  let uploaded = 0;
  for (let index = 0; index < files.length; index += 6) {
    const batch = files.slice(index, index + 6);
    await Promise.all(
      batch.map(async (file) => {
        const article = JSON.parse(readFileSync(path.join(dir, file), "utf8")) as Article;
        if (!article.slug) return;
        await persistArticleBlob(article);
        uploaded += 1;
      }),
    );
  }
  console.log(`Uploaded ${uploaded} articles to Blob`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
