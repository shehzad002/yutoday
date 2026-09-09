/**
 * Default: replay archived packets from frozen snapshots (no live web).
 * Optional: --live runs LIVE_RETRIEVAL_CHECK (retrieval outcomes only).
 */
import { writeFileSync } from "fs";
import {
  expectedCoreMatches,
  extractFromFrozenPacket,
  liveRetrievalCheck,
  loadArchivedSnapshots,
} from "../src/lib/v2/archived-source-evidence";

function malformedOrInverted(f: { subject?: string; predicate?: string; object?: string }) {
  const spo = `${f.subject || ""} | ${f.predicate || ""} | ${f.object || ""}`;
  if (/\bwon\b/i.test(f.predicate || "") && /happening|t happening/i.test(spo)) return "inverted_wont";
  if (/Dodge Charger/i.test(f.subject || "") && /won/i.test(f.predicate || "")) return "inverted_prize_winner";
  if (/Palestinians/i.test(f.subject || "") && /announced|banned/i.test(f.predicate || "")) return "inverted_actor";
  if (/Zelensky/i.test(f.subject || "") && /died_or_killed/i.test(f.predicate || "")) return "inverted_killed";
  if (/Navier-?Stokes/i.test(f.subject || "") && /announced/i.test(f.predicate || "")) return "inverted_actor";
  if (/Duane Arnold/i.test(f.subject || "") && /announced|received/i.test(f.predicate || "")) return "inverted_actor";
  if (/South America/i.test(f.subject || "") && /announced/i.test(f.predicate || "")) return "inverted_actor";
  return null;
}

async function main() {
  const live = process.argv.includes("--live");
  const file = loadArchivedSnapshots();
  const rows = [];
  let recovered = 0;
  let trueRejectAdmitted = 0;
  let falseMulti = 0;
  let inverted = 0;
  let eventMixing = 0;
  let provenance = 0;
  let recoveryPass = 0;
  let recoveryFail = 0;

  for (const packet of file.packets) {
    const extracted = extractFromFrozenPacket(packet);
    const expectedOk = expectedCoreMatches(extracted.facts, packet.expectedMultiCore);
    const bad = extracted.multiCore.map((f) => malformedOrInverted(f)).filter(Boolean);
    const smithsonianTold =
      /Smithsonian chief/i.test(packet.title) &&
      extracted.multiCore.some((f) => f.predicate === "told" || /putin/i.test(`${f.subject} ${f.object}`));
    const contaminated = extracted.facts.some((f) =>
      (f.provenance || []).some((p) => p.passageProvenanceValid === false && f.sourceIds.length >= 2 && f.role === "core"),
    );
    if (packet.kind === "recovery") {
      if (extracted.verifiedMulti > 0 && expectedOk && !bad.length) recoveryPass += 1;
      else recoveryFail += 1;
    }
    if (packet.gold === "FALSE_REJECT" && extracted.verifiedMulti > 0 && !smithsonianTold && bad.length === 0) {
      recovered += 1;
    }
    if (packet.gold === "TRUE_REJECT" && extracted.verifiedMulti > 0) {
      trueRejectAdmitted += 1;
      falseMulti += extracted.verifiedMulti;
    }
    if (bad.length) inverted += bad.length;
    if (smithsonianTold) eventMixing += 1;
    if (contaminated) provenance += 1;

    let liveChecks;
    if (live) {
      liveChecks = [];
      for (const source of packet.sources) {
        const check = await liveRetrievalCheck(source);
        liveChecks.push(check);
        console.log("LIVE_RETRIEVAL_CHECK", packet.id, source.name, check.classification, check.outcome);
      }
    }

    rows.push({
      id: packet.id,
      kind: packet.kind,
      clusterId: packet.clusterId,
      title: packet.title,
      gold: packet.gold || "UNKNOWN",
      verifiedMulti: extracted.verifiedMulti,
      expectedOk,
      multiCore: extracted.multiCore.map((f) => ({
        spo: [f.subject, f.predicate, f.object].join(" | "),
        sources: f.sourceIds.length,
        entailment: f.entailment,
      })),
      inverted: bad,
      smithsonianTold,
      contaminated,
      liveChecks,
    });
    console.log(
      packet.kind.padEnd(18),
      packet.id.padEnd(28),
      "verified=",
      extracted.verifiedMulti,
      "expectedOk=",
      expectedOk,
    );
  }

  const summary = {
    mode: live ? "FROZEN_EXTRACT_PLUS_LIVE_RETRIEVAL_CHECK" : "FROZEN_SNAPSHOT",
    recovery_pass: recoveryPass,
    recovery_fail: recoveryFail,
    FALSE_REJECT_recovered: recovered,
    TRUE_REJECT_incorrectly_admitted: trueRejectAdmitted,
    false_multi_CORE: falseMulti,
    inverted_malformed_CORE: inverted,
    event_mixing: eventMixing,
    provenance_contamination: provenance,
    live_retrieval_failures: live
      ? rows.flatMap((r) => (r.liveChecks || []).filter((c: { classification: string }) => c.classification === "RETRIEVAL_FAILURE")).length
      : 0,
  };
  writeFileSync("growth/v2/ARCHIVED-SNAPSHOT-REPLAY.json", JSON.stringify({ summary, rows }, null, 2));
  console.log("SUMMARY", summary);
  if (recoveryFail || trueRejectAdmitted || falseMulti || inverted || eventMixing || provenance) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
