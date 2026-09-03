import { ingestNews } from "./ingest";

let running = false;
let started = false;

async function tick() {
  if (running) return;
  running = true;
  try {
    const result = await ingestNews({ maxPublish: Number(process.env.INGEST_MAX || 80) });
    console.log(
      `[newsroom] fetched=${result.fetched} published=${result.published} skipped=${result.skipped} google=${result.discovery.googleNews} rss=${result.discovery.publisherRss} gdelt=${result.discovery.gdelt}`,
    );
    if (result.notes.length) console.log("[newsroom]", result.notes.join(" | "));
    if (result.errors.length) console.error("[newsroom]", result.errors.join(" | "));
  } catch (error) {
    console.error("[newsroom] ingest failed", error);
  } finally {
    running = false;
  }
}

export function startNewsLoop() {
  if (started) return;
  started = true;
  const minutes = Math.max(5, Number(process.env.INGEST_INTERVAL_MINUTES || 5));
  setTimeout(() => {
    void tick();
  }, 8_000);
  setInterval(() => {
    void tick();
  }, minutes * 60_000);
  console.log(`[newsroom] live desk started, every ${minutes} minutes`);
}
