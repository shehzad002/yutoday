import { repairThinArticles } from "../src/lib/repair-thin";

async function main() {
  const limit = Number(process.env.REPAIR_LIMIT || 16);
  const page = Number(process.env.REPAIR_PAGE || 1);
  console.log("[repair] start", { limit, page, api: Boolean(process.env.NEWS_API_URL) });
  const result = await repairThinArticles({ limit, page });
  console.log(JSON.stringify(result, null, 2));
  if (result.failed.length && !result.repaired) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
