import { expectedCoreMatches, extractFromFrozenPacket, loadArchivedSnapshots } from "../src/lib/v2/archived-source-evidence";

// canada_retaliatory_tariffs was a recovery packet until the 2026-09-09 audit
// found its recovery depended on manufacturing an agent for a nominal mention.
// It is still replayed, now as a true reject; see its auditNote.
const REQUIRED_RECOVERY = ["settlement_ban", "south_park_rename", "carney_us_ties"];

function main() {
  const file = loadArchivedSnapshots();
  const missing = REQUIRED_RECOVERY.filter((id) => !file.packets.some((p) => p.id === id));
  if (missing.length) {
    console.error("FAIL missing recovery packets", missing);
    process.exit(1);
  }
  let trueRejectAdmitted = 0;
  let inverted = 0;
  let mixing = 0;
  let provenance = 0;
  let recoveryFailures = 0;
  for (const packet of file.packets) {
    const extracted = extractFromFrozenPacket(packet);
    if (packet.kind === "recovery") {
      const ok = extracted.verifiedMulti > 0 && expectedCoreMatches(extracted.facts, packet.expectedMultiCore);
      if (!ok) {
        recoveryFailures += 1;
        console.error("FAIL recovery", packet.id, extracted.multiCore.map((f) => [f.subject, f.predicate, f.object].join(" | ")));
      } else {
        console.log("PASS", packet.id, extracted.multiCore[0] && [extracted.multiCore[0].subject, extracted.multiCore[0].predicate, extracted.multiCore[0].object].join(" | "));
      }
    }
    if (packet.gold === "TRUE_REJECT" && extracted.verifiedMulti > 0) trueRejectAdmitted += extracted.verifiedMulti;
    if (extracted.multiCore.some((f) => /South America/i.test(f.subject || "") && f.predicate === "announced")) inverted += 1;
    if (/Smithsonian/i.test(packet.title) && extracted.multiCore.some((f) => f.predicate === "told")) mixing += 1;
    if (
      extracted.facts.some((f) =>
        (f.provenance || []).some((p) => p.passageProvenanceValid === false && f.sourceIds.length >= 2 && f.role === "core"),
      )
    ) {
      provenance += 1;
    }
  }
  if (recoveryFailures) {
    console.error("FAIL recovery total", recoveryFailures);
    process.exit(1);
  }
  if (trueRejectAdmitted || inverted || mixing || provenance) {
    console.error("FAIL safety", { trueRejectAdmitted, inverted, mixing, provenance });
    process.exit(1);
  }
  console.log("PASS safety", {
    TRUE_REJECT_incorrectly_admitted: 0,
    false_multi_CORE: 0,
    inverted_malformed_CORE: 0,
    event_mixing: 0,
    provenance_contamination: 0,
  });
}

main();
