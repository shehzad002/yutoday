/**
 * Where do article sentences die on the way to becoming atomic facts?
 * Offline — replays the frozen shared-core diagnosis snapshot.
 *
 * Run: npx tsx scripts/v2-extraction-funnel.ts [--stage=drop_no_action_verb]
 */
import { readFileSync, writeFileSync } from "fs";
import { join } from "path";
import type { SourcePassage } from "../src/lib/source-article";
import { classifySourceTier } from "../src/lib/v2/sources";
import { beginExtractionTrace, buildAtomicFacts, endExtractionTrace } from "../src/lib/v2/facts";

const SNAPSHOT = join(process.cwd(), "growth/v2/snapshots/shared-core-diagnosis.json");

type FrozenSource = { url: string; name: string; paras: string[]; passages: SourcePassage[] };
type FrozenPacket = { clusterId: string; title: string; entities: string[]; sources: FrozenSource[] };

function main() {
  const snap = JSON.parse(readFileSync(SNAPSHOT, "utf8")) as { packets: FrozenPacket[] };
  const wanted = process.argv.find((a) => a.startsWith("--stage="))?.split("=")[1];

  const stageCounts: Record<string, number> = {};
  const samples: Record<string, string[]> = {};

  for (const packet of snap.packets) {
    beginExtractionTrace();
    buildAtomicFacts({
      cleanBySource: packet.sources.map((s) => ({
        url: s.url,
        paras: s.paras,
        passages: s.passages,
        tier: classifySourceTier(s.url, s.name),
        title: s.name,
      })),
      eventTitle: packet.title,
      eventEntities: packet.entities,
      eventId: packet.clusterId,
    });
    for (const entry of endExtractionTrace()) {
      const bucket = entry.stage.split(":")[0];
      stageCounts[bucket] = (stageCounts[bucket] || 0) + 1;
      samples[bucket] = samples[bucket] || [];
      if (samples[bucket].length < 25) samples[bucket].push(entry.sentence);
    }
  }

  const total = Object.values(stageCounts).reduce((a, b) => a + b, 0);
  console.log(`=== EXTRACTION FUNNEL (${snap.packets.length} packets, ${total} sentence outcomes) ===`);
  for (const [stage, n] of Object.entries(stageCounts).sort((a, b) => b[1] - a[1])) {
    console.log(String(n).padStart(5), `${((n / total) * 100).toFixed(1)}%`.padStart(7), stage);
  }

  if (wanted) {
    console.log(`\n=== SAMPLES: ${wanted} ===`);
    for (const s of samples[wanted] || []) console.log(" -", s);
  }

  writeFileSync(
    join(process.cwd(), "growth/v2/EXTRACTION-FUNNEL.json"),
    JSON.stringify({ stageCounts, samples }, null, 2),
  );
}

main();
