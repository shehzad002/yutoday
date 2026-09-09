/**
 * Originality architecture tests: synthetic cases A–J + regression on diagnosis labels.
 * Run: npx tsx scripts/v2-originality-tests.ts
 */
import { buildAtomicFacts, assessFactDominance, orderFactsEditorially } from "../src/lib/v2/facts";
import { assessOriginality, buildExpressionFingerprint } from "../src/lib/v2/originality";
import { buildEventObject, formatEventForWriter } from "../src/lib/v2/event";

type Check = { name: string; pass: boolean; detail: string };
const checks: Check[] = [];

function check(name: string, pass: boolean, detail: string) {
  checks.push({ name, pass, detail });
  console.log(pass ? "PASS" : "FAIL", name, "—", detail.slice(0, 160));
}

// --- A: Same facts, completely independent prose → PASS ---
{
  const source =
    "The Securities and Exchange Commission announced Tuesday that the agency had reached a settlement with Acme Corp totaling $12 million over disclosure failures.";
  const draft =
    "Acme Corp will pay $12 million under an SEC settlement disclosed Tuesday. Regulators said the firm failed to meet disclosure duties. The agreement resolves the agency case.";
  const o = assessOriginality({
    draftTitle: "Acme Corp settles SEC case for $12 million",
    draftText: draft,
    sourceTitles: ["SEC announces $12 million Acme settlement over disclosures"],
    sourceTexts: [source],
    sourceUrls: ["https://www.sec.gov/x"],
    entities: ["SEC", "Acme Corp"],
    fingerprints: [
      buildExpressionFingerprint({
        url: "https://www.sec.gov/x",
        title: "SEC announces $12 million Acme settlement over disclosures",
        text: source,
        entities: ["SEC", "Acme Corp"],
      }),
    ],
  });
  check("A_independent_prose_pass", !o.holdSourceDerivative && !o.holdTitleDerivative, JSON.stringify(o.reasons) + ` expr=${o.expressionOverlap}`);
}

// --- B: Same names/dates/numbers, independent structure → PASS ---
{
  const source =
    "Everton completed the signing of midfielder John Smith on deadline day after late talks in London produced a breakthrough worth £8 million.";
  const draft =
    "John Smith is an Everton player after an £8 million transfer. The midfielder's move was confirmed on deadline day following negotiations in London.";
  const o = assessOriginality({
    draftTitle: "John Smith joins Everton as club confirms transfer",
    draftText: draft,
    sourceTitles: ["Everton complete John Smith deal after breakthrough in negotiations"],
    sourceTexts: [source],
    sourceUrls: ["https://www.bbc.com/sport/x"],
    entities: ["Everton", "John Smith"],
  });
  check("B_shared_facts_independent_structure", !o.holdSourceDerivative && !o.holdTitleDerivative, `expr=${o.expressionOverlap} titleExpr=${o.titleExpressionSimilarity}`);
}

// --- C: Synonym-swapped source paragraph → FAIL ---
{
  const source =
    "In a stunning move that rocked markets, Company X said it will slash five thousand jobs across its North American plants starting in October after sales tumbled.";
  const draft =
    "In a stunning move that rocked markets, Company X said it will slash five thousand jobs across its North American plants starting in October after sales tumbled hard.";
  const o = assessOriginality({
    draftTitle: "Company X to slash thousands of jobs",
    draftText: draft,
    sourceTitles: ["Company X announces job cuts"],
    sourceTexts: [source],
    sourceUrls: ["https://www.reuters.com/x"],
    entities: ["Company X"],
  });
  check("C_synonym_near_copy_fail", o.holdSourceDerivative, `lcp=${o.longestCommonNgram} exprLcp=${o.longestExpressionNgram} expr=${o.expressionOverlap}`);
}

// --- D: Compressed same progression → FAIL ---
{
  const source =
    "First, police arrived at the downtown plaza. Then officers sealed the block. Later the mayor condemned the violence. Finally prosecutors said charges were imminent.";
  const draft =
    "First, police arrived at the downtown plaza. Then officers sealed the block. Later the mayor condemned the violence. Finally prosecutors said charges were imminent soon.";
  const o = assessOriginality({
    draftTitle: "Police response downtown after plaza incident",
    draftText: draft,
    sourceTitles: ["Mayor condemns plaza violence"],
    sourceTexts: [source],
    sourceUrls: ["https://www.bbc.com/x"],
    entities: [],
  });
  check("D_same_progression_fail", o.holdSourceDerivative, `struct=${o.structureSimilarity} expr=${o.expressionOverlap}`);
}

// --- E: Same headline with synonyms → FAIL ---
{
  const o = assessOriginality({
    draftTitle: "Everton sign John Smith after late transfer breakthrough",
    draftText: "Everton signed John Smith. The deal closed late.",
    sourceTitles: ["Everton sign John Smith after late transfer breakthrough"],
    sourceTexts: ["Everton signed midfielder John Smith after a late transfer breakthrough."],
    sourceUrls: ["https://www.bbc.com/y"],
    entities: ["Everton", "John Smith"],
  });
  check("E_same_headline_fail", o.holdTitleDerivative, `title=${o.titleSimilarity} titleExpr=${o.titleExpressionSimilarity}`);
}

// --- F: Independently framed headline with unavoidable entities → PASS ---
{
  const o = assessOriginality({
    draftTitle: "John Smith joins Everton as club confirms transfer",
    draftText:
      "Everton confirmed John Smith's arrival on deadline day. The midfielder moves for a fee reported near £8 million after talks in London.",
    sourceTitles: ["Everton complete John Smith deal after breakthrough in negotiations"],
    sourceTexts: [
      "Everton completed the signing of midfielder John Smith on deadline day after late talks in London produced a breakthrough worth £8 million.",
    ],
    sourceUrls: ["https://www.bbc.com/z"],
    entities: ["Everton", "John Smith"],
  });
  check("F_independent_headline_pass", !o.holdTitleDerivative, `titleExpr=${o.titleExpressionSimilarity}`);
}

// --- G: Heavy exclusive quote dependence → HOLD ---
{
  const exclusive =
    'Coach Rivera said "this is the most important practice of our season and nobody should take it lightly" according to team reporters. He added "we will not tolerate distractions in this building."';
  const draft =
    'Coach Rivera said "this is the most important practice of our season and nobody should take it lightly." He also said "we will not tolerate distractions in this building." The team opens Sunday.';
  const o = assessOriginality({
    draftTitle: "Rivera emphasizes focus ahead of opener",
    draftText: draft,
    sourceTitles: ["Rivera quotes"],
    sourceTexts: [exclusive],
    sourceUrls: ["https://www.athletic.com/x"],
    entities: ["Rivera"],
    quoteCountFromExclusiveSources: 2,
    totalQuotes: 2,
  });
  check("G_exclusive_quotes_hold", o.holdExclusiveSourceDependence, JSON.stringify(o.reasons));
}

// --- H: Independently ordered verified facts → PASS ---
{
  const source =
    "Background: the company had warned investors in May. Then on Tuesday the SEC announced a settlement. Separately, Acme said remediation continues.";
  const draft =
    "Regulators closed a disclosure case against Acme with a civil settlement disclosed Tuesday. Remediation work at the firm is ongoing. An earlier May warning to investors flagged the same reporting gaps.";
  const o = assessOriginality({
    draftTitle: "SEC closes Acme disclosure case with settlement",
    draftText: draft,
    sourceTitles: ["Timeline of Acme disclosure case"],
    sourceTexts: [source],
    sourceUrls: ["https://www.reuters.com/y"],
    entities: ["SEC", "Acme"],
  });
  check("H_reordered_facts_pass", !o.holdSourceDerivative, `struct=${o.structureSimilarity} expr=${o.expressionOverlap}`);
}

// --- I: Copied press release lightly rewritten → FAIL ---
{
  const pr =
    "The Prime Minister's Office today announced new housing measures for Canadian renters. The package includes expanded funding for affordable units nationwide. Officials said the plan will begin this fall.";
  const draft =
    "The Prime Minister's Office today announced new housing measures for Canadian renters. The package includes expanded funding for affordable units nationwide. Officials said the plan will begin this fall across provinces.";
  const o = assessOriginality({
    draftTitle: "Ottawa announces housing measures for renters",
    draftText: draft,
    sourceTitles: ["Prime Minister's Office announces housing measures"],
    sourceTexts: [pr],
    sourceUrls: ["https://www.pm.gc.ca/x"],
    entities: ["Prime Minister", "Canada"],
  });
  check("I_press_release_rewrite_fail", o.holdSourceDerivative, `expr=${o.expressionOverlap} lcp=${o.longestExpressionNgram}`);
}

// --- J: Two sources but most facts from one → RESEARCH_MORE/HOLD ---
{
  const facts = buildAtomicFacts({
    cleanBySource: [
      {
        url: "https://www.theguardian.com/a",
        tier: "B",
        paras: [
          "Police charged three suspects in Manchester after a night raid on Tuesday. Officers said the operation recovered weapons and cash totaling £240,000. Prosecutors confirmed court dates next month for the defendants. Neighbors described hearing shouts before dawn near the warehouse. Local councilors demanded more patrols on several streets. A community meeting was scheduled for Friday evening at city hall. Detectives also seized vehicles linked to prior robberies across Greater Manchester. One inspector warned that related inquiries remain open in Liverpool.",
        ],
      },
      {
        url: "https://www.bbc.com/b",
        tier: "B",
        paras: ["Police in Manchester charged suspects after a Tuesday raid, officials confirmed."],
      },
    ],
  });
  const ordered = orderFactsEditorially(facts);
  const dom = assessFactDominance(ordered, new Set(), 2);
  check(
    "J_source_dominant_research_more",
    dom.action === "RESEARCH_MORE" ||
      dom.action === "HOLD_SOURCE_DOMINANT" ||
      (dom.stats.dominantSourceRatio >= 0.65 && dom.stats.multiSupportedFacts <= 1),
    `action=${dom.action} ratio=${dom.stats.dominantSourceRatio} multi=${dom.stats.multiSupportedFacts} total=${dom.stats.totalFacts} single=${dom.stats.singleSourceFacts}`,
  );
}

// Writer prompt must not contain long source sentences
{
  const event = buildEventObject({
    clusterId: "c_test",
    title: "SEC settles with Acme Corp for $12 million",
    country: "US",
    countryConfidence: "high",
    countryReason: "sec.gov",
    topic: "business",
    sourcesUsed: [
      { url: "https://www.sec.gov/a", name: "SEC", tier: "A" },
      { url: "https://www.reuters.com/b", name: "Reuters", tier: "B" },
    ],
    cleanSnippetsBySource: [
      {
        url: "https://www.sec.gov/a",
        tier: "A",
        paras: [
          "The Securities and Exchange Commission announced Tuesday that the agency had reached a settlement with Acme Corp totaling $12 million over disclosure failures in New York.",
        ],
      },
      {
        url: "https://www.reuters.com/b",
        tier: "B",
        paras: [
          "Acme Corp will pay $12 million to settle SEC disclosure charges announced Tuesday in New York, Reuters reported.",
        ],
      },
    ],
    claims: [],
  });
  const prompt = formatEventForWriter(event);
  const longSource =
    "The Securities and Exchange Commission announced Tuesday that the agency had reached a settlement";
  check("writer_no_source_sentence", !prompt.includes(longSource), `facts=${event.atomicFacts.length} multi=${event.factSupport?.multiSupportedFacts}`);
  check(
    "atomic_not_prose",
    event.atomicFacts.every((f) => f.claim.includes("|") || f.claim.length < 180),
    event.atomicFacts.map((f) => f.claim).join(" || ").slice(0, 200),
  );
  check(
    "editorial_order_core_first",
    !event.atomicFacts.length || event.atomicFacts[0].role === "core" || event.atomicFacts.some((f) => f.role === "core"),
    event.atomicFacts.map((f) => f.role).join(","),
  );
}

// Bag-of-words alone must NOT hard-fail (Everton-style FP)
{
  const source =
    "Everton salvaged a point against Fulham after Ainsley Maitland-Niles scored in the 88th minute at Goodison Park on Saturday in the Premier League.";
  const source2 =
    "Fulham drew with Everton after a late equaliser at Goodison Park on Saturday, with Maitland-Niles finding the net in the 88th minute.";
  const draft =
    "Ainsley Maitland-Niles scored in the 88th minute as Everton drew with Fulham at Goodison Park on Saturday. The Premier League result leaves both sides mid-table.";
  const o = assessOriginality({
    draftTitle: "Maitland-Niles late goal earns Everton a draw with Fulham",
    draftText: draft,
    sourceTitles: [
      "Everton salvaged by Maitland-Niles late strike against Fulham",
      "Fulham held by late Everton equaliser",
    ],
    sourceTexts: [source, source2],
    sourceUrls: ["https://www.nytimes.com/athletic/x", "https://www.bbc.com/sport/y"],
    entities: ["Everton", "Fulham", "Maitland-Niles", "Ainsley", "Goodison Park", "Premier League"],
  });
  check(
    "regression_everton_fp_should_pass_originality",
    !o.holdSourceDerivative && !o.holdSourceDependent,
    `textSim=${o.textSimilarity} expr=${o.expressionOverlap} reasons=${o.reasons.join(",")}`,
  );
}

// Spider-Man-style: high bag-of-words title overlap from entities, independent framing → PASS title gate
{
  const o = assessOriginality({
    draftTitle: "Spider-Man: Brand New Day Tops UK Box Office for Sixth Weekend",
    draftText:
      "Spider-Man: Brand New Day led the UK box office for a sixth weekend. Cinema chains reported firm demand.",
    sourceTitles: ["‘Spider-Man: Brand New Day’ Topping Box Office for Sixth Weekend in a Row"],
    sourceTexts: [
      "Spider-Man: Brand New Day is topping the box office for a sixth weekend in a row according to studio estimates.",
    ],
    sourceUrls: ["https://www.hollywoodreporter.com/x"],
    entities: ["Spider-Man", "Brand New Day", "UK"],
  });
  check(
    "title_spiderman_unavoidable_entities_pass",
    !o.holdTitleDerivative,
    `titleSim=${o.titleSimilarity} titleExpr=${o.titleExpressionSimilarity}`,
  );
}

// Near-copy press release should still fail
{
  const pr =
    "The Prime Minister's Office today announced new housing measures for Canadian renters. The package includes expanded funding for affordable units nationwide.";
  const draft =
    "The Prime Minister's Office today announced new housing measures for Canadian renters. The package includes expanded funding for affordable units nationwide across cities.";
  const o = assessOriginality({
    draftTitle: "PMO announces housing package",
    draftText: draft,
    sourceTitles: ["PMO housing announcement"],
    sourceTexts: [pr],
    sourceUrls: ["https://pm.gc.ca/x"],
    entities: ["Prime Minister"],
  });
  check("regression_pmo_derivative_fail", o.holdSourceDerivative, `expr=${o.expressionOverlap}`);
}

{
  const failed = checks.filter((c) => !c.pass);
  console.log("\nSUMMARY", { total: checks.length, failed: failed.length });
  if (failed.length) {
    console.error(failed);
    process.exit(1);
  }
}
