/**
 * Build frozen archived-regression snapshots from local artifacts only.
 * Does not fetch the live web.
 */
import { mkdirSync, writeFileSync } from "fs";
import { dirname } from "path";
import { sourceFamily } from "../src/lib/v2/syndication";
import type { ArchivedRegressionPacket, ArchivedSourceEvidence } from "../src/lib/v2/archived-source-evidence";
import { ARCHIVED_SNAPSHOT_PATH } from "../src/lib/v2/archived-source-evidence";

type BottleneckPacket = {
  clusterId: string;
  title: string;
  research: { sources: { name: string; url: string; tier?: string }[] };
  perSource: { url: string; name: string; sample: string[] }[];
};

type GoldReplay = {
  rows: {
    clusterId: string;
    title: string;
    gold: string;
    sampleParas: { url: string; ok: boolean; sample?: string[] }[];
  }[];
};

function passageWrap(texts: string[]): ArchivedSourceEvidence["passages"] {
  return texts.map((text) => ({
    text,
    pageZone: "ARTICLE_BODY" as const,
    containerType: "article" as const,
    containerSelector: "archived_snapshot",
    extractionMethod: "dom_article" as const,
  }));
}

function sourceFrom(name: string, url: string, paras: string[], tier?: string): ArchivedSourceEvidence {
  return {
    url,
    name,
    family: sourceFamily(url, name),
    tier,
    paras,
    passages: passageWrap(paras),
  };
}

function main() {
  const bottleneck = require("../growth/v2/WRITE-ELIGIBLE-BOTTLENECK-RAW.json") as BottleneckPacket[];
  const goldReplay = require("../growth/v2/NO-SHARED-CORE-REPLAY.json") as GoldReplay;
  const byId = new Map(bottleneck.map((p) => [p.clusterId, p]));

  const recoverySpecs: { id: string; clusterId: string; expected: ArchivedRegressionPacket["expectedMultiCore"] }[] = [
    {
      id: "settlement_ban",
      clusterId: "c_92392964d43ff39b",
      expected: [{ subject: "UK France Canada", predicate: "announced", object: "settlement import ban" }],
    },
    {
      id: "south_park_rename",
      clusterId: "c_873e8dbe3fb30c5f",
      expected: [{ subject: "South Park", predicate: "announced", object: "name change" }],
    },
    {
      id: "canada_retaliatory_tariffs",
      clusterId: "c_45530d95a5c57fa0",
      expected: [{ subject: "Canada", predicate: "imposed", object: "counter tariffs" }],
    },
    {
      id: "carney_us_ties",
      clusterId: "c_d9a1a7b78559e652",
      expected: [{ subject: "Mark Carney", predicate: "said", object: "economic ties" }],
    },
  ];

  const packets: ArchivedRegressionPacket[] = [];

  for (const spec of recoverySpecs) {
    const raw = byId.get(spec.clusterId);
    if (!raw) throw new Error(`missing bottleneck packet ${spec.clusterId}`);
    packets.push({
      id: spec.id,
      kind: "recovery",
      clusterId: spec.clusterId,
      title: raw.title,
      gold: spec.id === "south_park_rename" || spec.id === "settlement_ban" ? "FALSE_REJECT" : "UNKNOWN",
      expectedMultiCore: spec.expected,
      sources: raw.perSource.map((s) => {
        const meta = raw.research.sources.find((x) => x.url === s.url);
        return sourceFrom(s.name, s.url, s.sample, meta?.tier);
      }),
    });
  }

  for (const otherId of ["c_29993a04fe3a49a6", "c_6a61197638300eb6", "c_0915780eb1e2b59c"]) {
    const raw = byId.get(otherId);
    if (!raw) continue;
    packets.push({
      id: `archived_${otherId}`,
      kind: "archived_other",
      clusterId: otherId,
      title: raw.title,
      gold: otherId === "c_6a61197638300eb6" ? "FALSE_REJECT" : "UNKNOWN",
      expectedMultiCore: [],
      sources: raw.perSource.map((s) => {
        const meta = raw.research.sources.find((x) => x.url === s.url);
        return sourceFrom(s.name, s.url, s.sample, meta?.tier);
      }),
    });
  }

  for (const row of goldReplay.rows.filter((r) => r.gold === "TRUE_REJECT")) {
    const sources = row.sampleParas
      .filter((s) => s.ok && s.sample?.length)
      .map((s) => sourceFrom(new URL(s.url).hostname.replace(/^www\./, ""), s.url, s.sample || []));
    if (sources.length < 2) continue;
    packets.push({
      id: `true_reject_${row.clusterId}`,
      kind: "gold_true_reject",
      clusterId: row.clusterId,
      title: row.title,
      gold: "TRUE_REJECT",
      expectedMultiCore: [],
      sources,
    });
  }

  mkdirSync(dirname(ARCHIVED_SNAPSHOT_PATH), { recursive: true });
  writeFileSync(
    ARCHIVED_SNAPSHOT_PATH,
    JSON.stringify(
      {
        generatedAt: "2026-09-08T21:30:00.000Z",
        note: "Frozen article passages for archived extraction replay. Do not treat live fetch failure as EXTRACTION_REGRESSION.",
        packets,
      },
      null,
      2,
    ),
  );
  console.log("wrote", ARCHIVED_SNAPSHOT_PATH, "packets", packets.length);
}

main();
