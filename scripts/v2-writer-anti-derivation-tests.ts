/**
 * Writer anti-derivation adversarial tests A–J.
 * Run: npx tsx scripts/v2-writer-anti-derivation-tests.ts
 */
import { buildAtomicFacts, assessFactDominance, orderFactsEditorially } from "../src/lib/v2/facts";
import { assessOriginality, buildExpressionFingerprint } from "../src/lib/v2/originality";
import { buildEventObject, formatEventForWriter } from "../src/lib/v2/event";
import {
  detectSourceProseLeak,
  looksLikeHiddenProse,
  sanitizeAtomicFactsForWriter,
  WRITER_INPUT_SCHEMA_DOC,
} from "../src/lib/v2/writer-input";
import { buildIndependentArticlePlan } from "../src/lib/v2/article-plan";

type Check = { name: string; pass: boolean; detail: string };
const checks: Check[] = [];

function check(name: string, pass: boolean, detail: string) {
  checks.push({ name, pass, detail });
  console.log(pass ? "PASS" : "FAIL", name, "—", detail.slice(0, 180));
}

console.log("SANITIZED_WRITER_INPUT_SCHEMA:\n", WRITER_INPUT_SCHEMA_DOC);

// A: same facts → independently structured prose → PASS
{
  const source =
    "Officials warned that dangerous rip current conditions are expected to continue along the coastline through Wednesday evening as Hurricane Lowell moves north.";
  const draft =
    "Coastal officials say rip currents remain dangerous through Wednesday evening while Hurricane Lowell tracks north. Swimmers face elevated risk along the shore.";
  const o = assessOriginality({
    draftTitle: "Rip-current risk remains as Hurricane Lowell tracks north",
    draftText: draft,
    sourceTitles: ["Officials warn of dangerous rip currents along coastline"],
    sourceTexts: [source],
    sourceUrls: ["https://www.example.com/a"],
    entities: ["Hurricane Lowell"],
  });
  check("A_independent_prose_pass", !o.holdSourceDerivative, `expr=${o.expressionOverlap} lcp=${o.longestExpressionNgram}`);
}

// B: source sentence synonym-spin → FAIL
{
  const source =
    "Officials warned that dangerous rip current conditions are expected to continue along the coastline through Wednesday evening.";
  const draft =
    "Officials cautioned that hazardous rip current conditions are anticipated to continue along the coastline through Wednesday evening.";
  const o = assessOriginality({
    draftTitle: "Officials caution on rip currents",
    draftText: draft,
    sourceTitles: ["Officials warn of rip currents"],
    sourceTexts: [source],
    sourceUrls: ["https://www.example.com/b"],
    entities: [],
  });
  check("B_synonym_spin_fail", o.holdSourceDerivative, `expr=${o.expressionOverlap} lcp=${o.longestExpressionNgram}`);
}

// C: same paragraph progression with new wording → FAIL
{
  const source =
    "First came the hurricane warning for Kauai. Then shelters opened overnight. Later ferries were canceled. Finally officials urged coastal residents to leave low areas.";
  const draft =
    "First arrived a hurricane warning for Kauai. Then overnight shelters opened. Later ferry routes stopped. Finally coastal residents were urged to leave low areas.";
  const o = assessOriginality({
    draftTitle: "Kauai prepares as hurricane warning expands",
    draftText: draft,
    sourceTitles: ["Timeline of Kauai hurricane response"],
    sourceTexts: [source],
    sourceUrls: ["https://www.example.com/c"],
    entities: ["Kauai"],
    fingerprints: [
      buildExpressionFingerprint({
        url: "https://www.example.com/c",
        title: "Timeline of Kauai hurricane response",
        text: source,
        entities: ["Kauai"],
      }),
    ],
  });
  check(
    "C_same_progression_fail",
    o.holdSourceDerivative || o.structureSimilarity >= 0.5,
    `struct=${o.structureSimilarity} hold=${o.holdSourceDerivative}`,
  );
}

// D: distinctive 8+ token phrase lifted → FAIL
{
  const phrase = "life-threatening surf and rip current conditions across many of the hawaiian islands";
  const source = `The center said ${phrase} would persist.`;
  const draft = `Forecasters said ${phrase} would persist into Tuesday.`;
  const o = assessOriginality({
    draftTitle: "Surf risk persists near Hawaiian islands",
    draftText: draft,
    sourceTitles: ["Center issues surf warning"],
    sourceTexts: [source],
    sourceUrls: ["https://www.example.com/d"],
    entities: [],
  });
  check("D_distinctive_phrase_fail", o.holdSourceDerivative && o.longestExpressionNgram >= 8, `lcp=${o.longestExpressionNgram}`);
}

// E: factual names/dates/numbers only → should not cause expression failure
{
  const source =
    "On Monday, September 7, 2026, Hurricane Lowell, a Category 3 storm with 115-mph winds, approached Kauai and Niihau according to the National Hurricane Center.";
  const draft =
    "The National Hurricane Center placed Kauai and Niihau under threat from Hurricane Lowell on 7 September 2026. The storm was classified Category 3, with maximum sustained winds near 115 mph.";
  const o = assessOriginality({
    draftTitle: "Category 3 Hurricane Lowell nears Kauai and Niihau",
    draftText: draft,
    sourceTitles: ["Hurricane Lowell approaches Kauai"],
    sourceTexts: [source],
    sourceUrls: ["https://www.apnews.com/e"],
    entities: ["Hurricane Lowell", "Kauai", "Niihau", "National Hurricane Center", "Category"],
  });
  check("E_names_dates_numbers_pass", !o.holdSourceDerivative, `expr=${o.expressionOverlap} text=${o.textSimilarity} lcp=${o.longestExpressionNgram}`);
}

// F: attributed necessary quote → handled correctly (quotes excluded from LCP)
{
  const quote = "will not acquiesce in the destruction of the two-state solution";
  const source = `The foreign secretary said "${quote}" during the debate.`;
  const draft = `The foreign secretary said "${quote}" in parliamentary debate. Separate talks continued in London.`;
  const o = assessOriginality({
    draftTitle: "UK foreign secretary addresses two-state solution",
    draftText: draft,
    sourceTitles: ["Foreign secretary speech"],
    sourceTexts: [source],
    sourceUrls: ["https://www.bbc.com/f"],
    entities: ["UK"],
  });
  check(
    "F_attributed_quote_ok",
    !o.holdSourceDerivative || o.longestExpressionNgram < 8,
    `hold=${o.holdSourceDerivative} lcp=${o.longestExpressionNgram} quotes=${o.quoteOverlap}`,
  );
}

// G: atomic facts containing hidden prose → sanitization catches it
{
  const dirty =
    "Officials warned that dangerous rip current conditions are expected to continue along the coastline";
  check("G_hidden_prose_detected", looksLikeHiddenProse(dirty), dirty.slice(0, 80));
  const facts = buildAtomicFacts({
    cleanBySource: [
      {
        url: "https://a.example/1",
        tier: "B",
        paras: [dirty + " through Wednesday as Hurricane Lowell moves north of the islands."],
      },
      {
        url: "https://b.example/2",
        tier: "B",
        paras: [
          "Hurricane Lowell moved north of Hawaii on Wednesday while agencies maintained coastal rip-current alerts.",
        ],
      },
    ],
  });
  const sanitized = sanitizeAtomicFactsForWriter(facts);
  check(
    "G_sanitized_objects_short",
    sanitized.every((f) => f.object.split(/\s+/).length <= 10 && !looksLikeHiddenProse(f.object)),
    sanitized.map((f) => f.object).join(" || ").slice(0, 200),
  );
}

// H: writer input contains source paragraph → test FAILS (detect leak)
{
  const sourcePara =
    "The Securities and Exchange Commission announced Tuesday that the agency had reached a settlement with Acme Corp totaling $12 million over disclosure failures in New York City markets.";
  const event = buildEventObject({
    clusterId: "c_h",
    title: "SEC settles with Acme Corp for $12 million",
    country: "US",
    countryConfidence: "high",
    countryReason: "sec",
    topic: "business",
    sourcesUsed: [
      { url: "https://www.sec.gov/a", name: "SEC", tier: "A" },
      { url: "https://www.reuters.com/b", name: "Reuters", tier: "B" },
    ],
    cleanSnippetsBySource: [
      { url: "https://www.sec.gov/a", tier: "A", paras: [sourcePara] },
      {
        url: "https://www.reuters.com/b",
        tier: "B",
        paras: ["Acme Corp will pay $12 million to settle SEC disclosure charges announced Tuesday."],
      },
    ],
    claims: [],
  });
  const prompt = formatEventForWriter(event);
  const leak = detectSourceProseLeak(prompt, [sourcePara]);
  check("H_writer_input_no_source_para", !leak.leaked && !prompt.includes(sourcePara.slice(0, 50)), `leaked=${leak.leaked} sample=${leak.sample || "none"}`);
}

// I: no multi-supported CORE fact → no draft (RESEARCH_MORE)
{
  const facts = orderFactsEditorially(
    buildAtomicFacts({
      cleanBySource: [
        {
          url: "https://a.example/i1",
          tier: "B",
          paras: [
            "City council discussed a minor zoning tweak on Maple Street after a neighborhood petition gathered signatures last spring without a final vote.",
          ],
        },
        {
          url: "https://b.example/i2",
          tier: "B",
          paras: ["Separately, a parks board delayed a playground paint project until next fiscal year."],
        },
      ],
    }),
  );
  const dom = assessFactDominance(facts, new Set(), 2);
  check(
    "I_no_multi_core_no_draft",
    !dom.ok && (dom.action === "RESEARCH_MORE" || dom.stats.multiSupportedCoreFacts < 1),
    `action=${dom.action} multiCore=${dom.stats.multiSupportedCoreFacts} multi=${dom.stats.multiSupportedFacts}`,
  );
}

// J: dominant source packet → RESEARCH_MORE
{
  const facts = orderFactsEditorially(
    buildAtomicFacts({
      cleanBySource: [
        {
          url: "https://www.theguardian.com/j1",
          tier: "B",
          paras: [
            "Police charged three suspects in Manchester after a night raid on Tuesday. Officers said the operation recovered weapons and cash totaling £240,000. Prosecutors confirmed court dates next month for the defendants. Neighbors described hearing shouts before dawn near the warehouse. Local councilors demanded more patrols on several streets. A community meeting was scheduled for Friday evening at city hall. Detectives also seized vehicles linked to prior robberies across Greater Manchester.",
          ],
        },
        {
          url: "https://www.bbc.com/j2",
          tier: "B",
          paras: ["Police in Manchester charged suspects after a Tuesday raid, officials confirmed."],
        },
      ],
    }),
  );
  const dom = assessFactDominance(facts, new Set(), 2);
  check(
    "J_dominant_source_research_more",
    dom.action === "RESEARCH_MORE" ||
      dom.action === "HOLD_SOURCE_DOMINANT" ||
      (dom.stats.dominantSourceRatio >= 0.7 && !dom.ok),
    `action=${dom.action} ratio=${dom.stats.dominantSourceRatio} multi=${dom.stats.multiSupportedFacts}`,
  );
}

// Plan replan smoke
{
  const facts = orderFactsEditorially(
    buildAtomicFacts({
      cleanBySource: [
        {
          url: "https://a.example/p1",
          tier: "A",
          paras: [
            "The SEC announced Tuesday a $12 million settlement with Acme Corp over disclosure failures. Acme will pay the civil penalty in New York.",
          ],
        },
        {
          url: "https://b.example/p2",
          tier: "B",
          paras: [
            "Acme Corp settled SEC disclosure charges for $12 million announced Tuesday, with payment due in New York.",
          ],
        },
      ],
    }),
  );
  const plan = buildIndependentArticlePlan(facts, []);
  check("plan_has_lede", plan.ledeFocus.length > 10, plan.ledeFocus.slice(0, 100));
}

{
  const failed = checks.filter((c) => !c.pass);
  console.log("\nSUMMARY", { total: checks.length, failed: failed.length });
  if (failed.length) {
    console.error(failed);
    process.exit(1);
  }
}
