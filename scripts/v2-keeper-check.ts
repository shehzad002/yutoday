import { listKeptNewsSlugs } from "../src/lib/keep-pages";

async function main() {
  const slugs = listKeptNewsSlugs();
  console.log("keepers", slugs.length);
  const rows: {
    slug: string;
    status: number;
    canonicalOk: boolean;
    indexable: boolean;
  }[] = [];

  for (const slug of slugs) {
    const url = `https://yutoday.com/news/${slug}`;
    try {
      const res = await fetch(url, { redirect: "follow" });
      const html = await res.text();
      const canonical = (html.match(/rel="canonical"\s+href="([^"]+)"/i) || [])[1] || "";
      const robots = (html.match(/name="robots"\s+content="([^"]+)"/i) || [])[1] || "";
      rows.push({
        slug,
        status: res.status,
        canonicalOk: canonical.includes(`/news/${slug}`),
        indexable: !/noindex/i.test(robots),
      });
    } catch {
      rows.push({ slug, status: 0, canonicalOk: false, indexable: false });
    }
    await new Promise((r) => setTimeout(r, 60));
  }

  const sm = await fetch("https://yutoday.com/sitemap.xml");
  const smText = await sm.text();
  const inSitemap = slugs.filter((s) => smText.includes(`/news/${s}`)).length;

  const http200 = rows.filter((r) => r.status === 200).length;
  const canonicalOk = rows.filter((r) => r.canonicalOk).length;
  const indexable = rows.filter((r) => r.indexable).length;
  const bad = rows.filter((r) => r.status !== 200 || !r.canonicalOk || !r.indexable);

  console.log(
    JSON.stringify(
      {
        keepers: slugs.length,
        http200,
        canonicalOk,
        indexable,
        sitemapStatus: sm.status,
        keepersInSitemap: inSitemap,
        bad: bad.slice(0, 10),
      },
      null,
      2,
    ),
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
