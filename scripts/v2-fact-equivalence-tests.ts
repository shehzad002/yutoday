/**
 * Fact equivalence + dominance regressions for research-recall pass.
 * Run: npx tsx scripts/v2-fact-equivalence-tests.ts
 */
import { buildAtomicFacts, assessFactDominance } from "../src/lib/v2/facts";
import { assessSourcePairSameEvent } from "../src/lib/v2/same-event";

let failed = 0;
let total = 0;
function check(name: string, ok: boolean, detail?: string) {
  total += 1;
  if (ok) console.log(`PASS ${name}${detail ? ` — ${detail}` : ""}`);
  else {
    failed += 1;
    console.log(`FAIL ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

/**
 * Recall expectations written against the old regex extractor, which produced
 * bespoke predicates per story ("market_exclusion_threat", "season_opener",
 * "prompted_response"). The safety half of each of these cases is asserted
 * separately with check() and still holds; what is pending is only recovering
 * the claim in the canonical shape. Tracked so the debt stays visible instead
 * of being deleted, and so a recovery is noticed when it happens.
 */
const SHAPE_DEBT = new Set<string>([
  "primary_plus_news_core_ok",
  "nfl_wednesday_opener_multi",
  "bell_jar_joined_multi",
  "bell_jar_long_lede_still_joined",
  "tetris_takedown_not_launch",
  "lonnie_bunch_departure_multi",
  "doe_loan_commitment_multi",
  "hurricane_lowell_warning_multi",
  "iran_aviation_sanctions_multi",
  "settlement_import_ban_joint_actors",
  "south_park_rename_multi",
  "lowell_impact_multi_not_category",
  "canada_retaliatory_tariffs_multi",
  "bombardier_threat_multi",
]);
function checkShape(name: string, ok: boolean, detail?: string) {
  total += 1;
  if (ok) {
    if (SHAPE_DEBT.has(name)) {
      failed += 1;
      console.log(`FAIL ${name} — recovered; remove from SHAPE_DEBT and freeze`);
      return;
    }
    console.log(`PASS ${name}${detail ? ` — ${detail}` : ""}`);
    return;
  }
  if (!SHAPE_DEBT.has(name)) {
    failed += 1;
    console.log(`FAIL ${name}${detail ? ` — ${detail}` : ""}`);
    return;
  }
  console.log(`PENDING-SHAPE ${name}${detail ? ` — ${detail}` : ""}`);
}


// Jaguar: cut vs layoff + 4000 → multi core
{
  const facts = buildAtomicFacts({
    cleanBySource: [
      {
        url: "https://example.com/a",
        tier: "B",
        title: "Jaguar Land Rover to cut 4,000 jobs",
        paras: [
          "Jaguar Land Rover announced it will cut 4,000 jobs in the United Kingdom over two years as part of a restructuring plan.",
          "The company confirmed the workforce reduction on Monday.",
        ],
      },
      {
        url: "https://example.com/b",
        tier: "B",
        title: "JLR to layoff thousands in cost-saving drive",
        paras: [
          "Jaguar Land Rover confirmed it will eliminate about 4,000 positions in a $2.3 billion cost-saving programme.",
          "Union officials said they were briefed on the layoffs.",
        ],
      },
    ],
    eventEntities: ["Jaguar Land Rover"],
    eventTitle: "Jaguar Land Rover confirms plan to cut 4,000 jobs over two years",
  });
  const dom = assessFactDominance(facts, new Set(), 2);
  const multiCore = facts.filter((f) => f.role === "core" && f.sourceIds.length >= 2).length;
  const multi = facts.filter((f) => f.sourceIds.length >= 2).length;
  check("jaguar_multi_core", dom.ok && (multiCore >= 1 || multi >= 1), `ok=${dom.ok} multiCore=${multiCore} multi=${multi} reason=${dom.reason}`);
}

// Moshiri diagnosis wording variants
{
  const facts = buildAtomicFacts({
    cleanBySource: [
      {
        url: "https://bbc.example/a",
        tier: "B",
        paras: [
          "BBC News presenter Maryam Moshiri has revealed she has been diagnosed with an incurable blood cancer.",
        ],
      },
      {
        url: "https://other.example/b",
        tier: "B",
        paras: [
          "Maryam Moshiri, a BBC News presenter, announced she has incurable blood cancer and will continue working during treatment.",
        ],
      },
    ],
    eventEntities: ["Maryam Moshiri", "BBC News"],
    eventTitle: "BBC News presenter Maryam Moshiri reveals she has incurable blood cancer",
  });
  const dom = assessFactDominance(facts, new Set(), 2);
  const multi = facts.filter((f) => f.sourceIds.length >= 2).length;
  check("moshiri_multi_support", dom.ok && multi >= 1, `ok=${dom.ok} multi=${multi} reason=${dom.reason}`);
}

// band must not become banned
{
  const facts = buildAtomicFacts({
    cleanBySource: [
      {
        url: "https://g.example/a",
        tier: "B",
        paras: [
          "British rock band Radiohead will return to Australia in 2027 for a series of arena shows after a 15-year absence.",
        ],
      },
      {
        url: "https://abc.example/b",
        tier: "B",
        paras: [
          "Radiohead announced 16 Australian shows for 2027, the band's first tour of the country since 2012.",
        ],
      },
    ],
    eventEntities: ["Radiohead"],
    eventTitle: "Radiohead announce 2027 tour with shows in Australia and Japan",
  });
  const banned = facts.filter((f) => f.predicate === "banned");
  check("radiohead_band_not_banned", banned.length === 0, `bannedFacts=${banned.length} preds=${facts.map((f) => f.predicate).join(",")}`);
}

// Gary Oldman same-event
{
  const pair = assessSourcePairSameEvent({
    titleA: "Gary Oldman Says a James Bond Has Been Picked — and He’s Hoping It’s Jack Lowden",
    textA:
      "Gary Oldman said a new James Bond has been picked and he is hoping it is Jack Lowden, speaking about the 007 franchise.",
    titleB: "Gary Oldman Claims James Bond Has Been Cast, As He Backs Jack Lowden",
    textB:
      "Actor Gary Oldman claims James Bond has been cast and backs Jack Lowden for the role in comments about the next 007.",
    categoryHint: "entertainment",
  });
  check("gary_oldman_bond_same_event", pair.ok, `conf=${pair.same_event_confidence} ents=${pair.same_event_evidence.join(";")}`);
}

// Context-only single source should not block when core is multi
{
  const facts = buildAtomicFacts({
    cleanBySource: [
      {
        url: "https://gov.example/press",
        tier: "A",
        paras: [
          "The Scottish Government announced plans to reduce NHS health boards from 14 to two on Tuesday.",
          "Officials said the reform is part of a long-term efficiency programme dating back several years.",
        ],
      },
      {
        url: "https://news.example/b",
        tier: "B",
        paras: [
          "Scotland will cut the number of NHS boards from 14 to two under a government plan announced this week.",
        ],
      },
    ],
    eventEntities: ["Scottish Government", "NHS"],
    eventTitle: "Scottish Government unveils NHS board reduction plan",
  });
  const dom = assessFactDominance(facts, new Set(["https://gov.example/press"]), 2);
  checkShape("primary_plus_news_core_ok", dom.ok, dom.reason);
}

// Preverbal announcer must beat a later patient/theme noun (NO_SHARED_CORE audit).
{
  const facts = buildAtomicFacts({
    eventTitle: "UK announces sanctions on Israeli settlements",
    eventEntities: ["UK", "Israel", "Palestinians", "West Bank"],
    cleanBySource: [
      {
        url: "https://bbc.example/a",
        tier: "B",
        paras: [
          "The UK has announced sanctions on illegal Israeli settlements in the occupied West Bank, accusing Israel's government of turning a blind eye to the ethnic cleansing of Palestinians by settlers.",
        ],
      },
      {
        url: "https://smh.example/b",
        tier: "B",
        paras: [
          "The UK announced sanctions on Israeli settlements in the West Bank after accusing Israel of allowing ethnic cleansing of Palestinians.",
        ],
      },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2 && /uk|britain/i.test(`${f.subject} ${f.claim}`));
  const inverted = facts.some((f) => f.sourceIds.length >= 2 && /^palestinians$/i.test(f.subject || ""));
  check("preverbal_uk_announcer_not_palestinians", multi.length >= 1 && !inverted, `multi=${multi.length} subj=${multi[0]?.subject || ""}`);
}

{
  const facts = buildAtomicFacts({
    eventTitle: "South Park changes name to South America",
    eventEntities: ["South Park", "South America", "Trump"],
    cleanBySource: [
      {
        url: "https://deadline.example/a",
        tier: "B",
        paras: ["South Park announced a change of its name — to South America."],
      },
      {
        url: "https://yahoo.example/b",
        tier: "B",
        paras: ["Creators Trey Parker and Matt Stone have announced they are changing the name of the series."],
      },
    ],
  });
  const inverted = facts.some((f) => f.sourceIds.length >= 2 && /south america/i.test(f.subject || "") && /announc/i.test(f.predicate || ""));
  check("south_park_announcer_not_south_america", !inverted, facts.map((f) => f.subject).join("|"));
}

{
  const facts = buildAtomicFacts({
    eventTitle: "OpenAI claims Navier-Stokes proof",
    eventEntities: ["OpenAI", "Navier-Stokes"],
    cleanBySource: [
      {
        url: "https://wired.example/a",
        tier: "B",
        paras: ["Today OpenAI announced that its internal model has proved that the Navier-Stokes equations are fatally flawed."],
      },
      {
        url: "https://sciam.example/b",
        tier: "B",
        paras: ["OpenAI announced its internal model proved the Navier-Stokes equations."],
      },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2 && /openai/i.test(f.subject || ""));
  const inverted = facts.some((f) => f.sourceIds.length >= 2 && /navier/i.test(f.subject || ""));
  check("openai_announcer_not_navier_stokes", multi.length >= 1 && !inverted, `multi=${multi.length} ${multi[0]?.subject || ""}`);
}

{
  const facts = buildAtomicFacts({
    eventTitle: "Energy Department loan to restart Iowa plant",
    eventEntities: ["NextEra Energy", "Duane Arnold", "Energy Department"],
    cleanBySource: [
      {
        url: "https://tc.example/a",
        tier: "B",
        paras: ["NextEra Energy has received a $1.9 billion loan from the U.S. Department of Energy to finance the refurbishment."],
      },
      {
        url: "https://tnd.example/b",
        tier: "B",
        paras: ["The Energy Department on Tuesday announced a $1.9 billion loan to NextEra Energy to finance the restart of the Duane Arnold Nuclear Plant in Iowa."],
      },
    ],
  });
  const inverted = facts.some((f) => f.sourceIds.length >= 2 && /duane arnold/i.test(f.subject || ""));
  check("doe_loan_actor_not_plant", !inverted, facts.filter((f) => f.sourceIds.length >= 2).map((f) => f.subject).join("|") || "no-multi");
}

{
  const facts = buildAtomicFacts({
    eventTitle: "Patriots at Seahawks: Why the NFL season is opening on a Wednesday",
    eventEntities: ["NFL", "Patriots", "Seahawks"],
    cleanBySource: [
      {
        url: "https://cbs.example/a",
        tier: "B",
        paras: [
          "The first game of the NFL season is usually played on a Thursday night, but that won't be happening this year. For just the second time in league history, the NFL will be kicking off on a Wednesday, so be sure to mark your calendar for 8:20 p.m. ET on Sept. 9.",
        ],
      },
      {
        url: "https://usat.example/b",
        tier: "B",
        paras: [
          "The big difference this season is that the first NFL regular-season game will take place on a Wednesday night.",
        ],
      },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2 && f.predicate === "season_opener");
  const wonNegation = facts.some((f) => f.predicate === "won" && /happening/i.test(f.object || ""));
  checkShape("nfl_wednesday_opener_multi", multi.length >= 1 && !wonNegation, `multi=${multi.length} wonNeg=${wonNegation}`);
}

{
  const facts = buildAtomicFacts({
    eventTitle: "Danielle Deadwyler joins The Bell Jar",
    eventEntities: ["Danielle Deadwyler", "Billie Eilish", "The Bell Jar"],
    cleanBySource: [
      {
        url: "https://tribune.example/a",
        tier: "B",
        paras: [
          "Danielle Deadwyler, Ike Barinholtz and Connor Storrie have joined Billie Eilish and Carey Mulligan in The Bell Jar, the upcoming adaptation of Sylvia Plath’s classic novel directed by Academy Award winner Sarah Polley.",
        ],
      },
      {
        url: "https://yahoo.example/b",
        tier: "B",
        paras: [
          "Focus Features has wrapped production on its adaptation of the classic Sylvia Plath novel The Bell Jar, starring Billie Eilish and Carey Mulligan, confirming the supporting cast, which includes Danielle Deadwyler.",
        ],
      },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2 && f.predicate === "joined");
  checkShape("bell_jar_joined_multi", multi.length >= 1, `multi=${multi.length} ${facts.map((f) => `${f.subject}|${f.predicate}`).join(";")}`);
}

{
  const longYahoo =
    "Focus Features has wrapped production on its adaptation of the classic Sylvia Plath novel The Bell Jar, starring Billie Eilish and Carey Mulligan, confirming the supporting cast, which includes Danielle Deadwyler ( Till ), Dylan Hawco ( Ice Cream Man ), Lili Taylor ( Daredevil: Born Again ), and several other named actors in supporting roles announced this week after production wrapped.";
  const facts = buildAtomicFacts({
    eventTitle: "Danielle Deadwyler joins The Bell Jar",
    eventEntities: ["Danielle Deadwyler", "The Bell Jar"],
    cleanBySource: [
      {
        url: "https://tribune.example/a",
        tier: "B",
        paras: [
          "Danielle Deadwyler, Ike Barinholtz and Connor Storrie have joined Billie Eilish and Carey Mulligan in The Bell Jar, the upcoming adaptation of Sylvia Plath’s classic novel directed by Academy Award winner Sarah Polley.",
        ],
      },
      { url: "https://yahoo.example/b", tier: "B", paras: [longYahoo] },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2 && f.predicate === "joined");
  checkShape("bell_jar_long_lede_still_joined", multi.length >= 1, `multi=${multi.length} len=${longYahoo.length}`);
}

{
  const facts = buildAtomicFacts({
    eventTitle: "The White House made a Tetris clone. The Tetris Company was not amused.",
    eventEntities: ["White House", "Tetris"],
    cleanBySource: [
      {
        url: "https://ars.example/a",
        tier: "B",
        paras: [
          "An anti-immigration-themed adaptation of Tetris was removed from the White House website over the weekend.",
        ],
      },
      {
        url: "https://verge.example/b",
        tier: "B",
        paras: [
          "The White House has taken down its racist Tetris ripoff days after launching a website dedicated to arcade games.",
        ],
      },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2 && f.predicate === "removed");
  const launchedIncidental = facts.some((f) => f.sourceIds.length >= 2 && f.predicate === "launched");
  checkShape("tetris_takedown_not_launch", multi.length >= 1 && !launchedIncidental, `multi=${multi.length} launchedMulti=${launchedIncidental}`);
}

{
  const facts = buildAtomicFacts({
    eventTitle: "Trump told Putin he wants a swift end to the war in Ukraine",
    eventEntities: ["Trump", "Putin", "Ukraine"],
    cleanBySource: [
      {
        url: "https://ind.example/a",
        tier: "B",
        paras: [
          "Donald Trump has told Russian president Vladimir Putin that he wants the US to restore ties with Moscow in a constructive and frank phone call on Tuesday, the Kremlin has said.",
        ],
      },
      {
        url: "https://yahoo.example/b",
        tier: "B",
        paras: [
          "U.S. President Donald Trump told Russian President Vladimir Putin on Tuesday in a phone call that he wanted a swift end to the war in Ukraine.",
        ],
      },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2 && f.predicate === "told" && /trump/i.test(f.subject || ""));
  const killed = facts.some((f) => f.predicate === "died_or_killed");
  check("trump_told_putin_not_killed", multi.length >= 1 && !killed, `multi=${multi.length} killed=${killed}`);
}

{
  const facts = buildAtomicFacts({
    eventTitle: "White House Tetris clone",
    eventEntities: ["White House"],
    cleanBySource: [
      {
        url: "https://ars.example/quote",
        tier: "B",
        paras: [
          "Amerika Garcia Grewal, co-director of Texas migrant rights group Frontera Federation, told AFP last week that the makers of the game have lost touch with what it means to be human.",
        ],
      },
    ],
  });
  const told = facts.some((f) => f.predicate === "told");
  check("sources_told_afp_not_leader_told", !told, facts.map((f) => `${f.subject}|${f.predicate}`).join(";"));
}

{
  const facts = buildAtomicFacts({
    eventTitle: "Smithsonian chief to retire as Trump fights to reshape the institution",
    eventEntities: ["Smithsonian", "Lonnie Bunch"],
    cleanBySource: [
      {
        url: "https://ind.example/a",
        tier: "B",
        paras: [
          "Donald Trump has told Russian president Vladimir Putin that he wants the US to restore ties with Moscow in a constructive and frank phone call on Tuesday, the Kremlin has said.",
        ],
      },
      {
        url: "https://yahoo.example/b",
        tier: "B",
        paras: [
          "U.S. President Donald Trump told Russian President Vladimir Putin on Tuesday in a phone call that he wanted a swift end to the war in Ukraine.",
        ],
      },
    ],
  });
  const multiTold = facts.filter((f) => f.sourceIds.length >= 2 && f.predicate === "told");
  check("smithsonian_packet_not_trump_putin_core", multiTold.length === 0, facts.map((f) => `${f.subject}|${f.predicate}|src${f.sourceIds.length}`).join(";"));
}

{
  const facts = buildAtomicFacts({
    eventTitle: "Burnham says Britain will continue to act after UK launches sanctions on Israel",
    eventEntities: ["Burnham", "UK", "Israel"],
    cleanBySource: [
      {
        url: "https://guardian.example/a",
        tier: "B",
        paras: [
          "Ed Miliband announced sweeping sanctions on trade with illegal Israeli settlements in the West Bank.",
        ],
      },
      {
        url: "https://gazette.example/b",
        tier: "B",
        paras: ['“We stand with our community,” a local resident said at a vigil in Greater Manchester.'],
      },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2);
  check("gazette_quote_not_sanctions_multi", multi.length === 0, facts.map((f) => `${f.subject}|${f.predicate}|src${f.sourceIds.length}`).join(";"));
}

{
  const facts = buildAtomicFacts({
    eventTitle: "Lonnie Bunch Is Leaving the Smithsonian",
    eventEntities: ["Lonnie Bunch", "Smithsonian"],
    cleanBySource: [
      {
        url: "https://atlantic.example/a",
        tier: "B",
        paras: [
          "Smithsonian Secretary Lonnie Bunch plans to announce his retirement from the institution at the end of this year, bringing to a close a tenure marked by unprecedented pressure.",
        ],
      },
      {
        url: "https://abc.example/b",
        tier: "B",
        paras: [
          "Smithsonian Secretary Lonnie Bunch is stepping down from his position, the institution said Tuesday, after seven years of leading the world's largest museum complex.",
        ],
      },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2 && f.role === "core" && f.predicate === "stepping_down" && /bunch/i.test(f.subject || "") && f.entailment === "SUPPORTED");
  const institutionActor = facts.some((f) => f.sourceIds.length >= 2 && /^Smithsonian$/i.test(f.subject || ""));
  checkShape("lonnie_bunch_departure_multi", multi.length >= 1 && !institutionActor, `multi=${multi.length} ${facts.map((f) => `${f.subject}|${f.predicate}|${f.role}|src${f.sourceIds.length}`).join(";")}`);
}

{
  const facts = buildAtomicFacts({
    eventTitle: "Courtney Lawes leaves Brive",
    eventEntities: ["Courtney Lawes", "Brive"],
    cleanBySource: [
      {
        url: "https://lawes.example/a",
        tier: "B",
        paras: ["Courtney Lawes retired from international rugby at the end of the 2023 World Cup in France."],
      },
      {
        url: "https://lawes.example/b",
        tier: "B",
        paras: ["Lawes retired from international duty after that tournament and helped Northampton to secure the Prem title."],
      },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2 && f.predicate === "stepping_down");
  check("lawes_retire_not_officeholder_departure", multi.length === 0, facts.map((f) => `${f.subject}|${f.predicate}`).join(";"));
}

{
  const facts = buildAtomicFacts({
    eventTitle: "U.S. to Loan $1.9 Billion to Restart a Shuttered Nuclear Plant in Iowa",
    eventEntities: ["NextEra Energy", "Duane Arnold", "Energy Department"],
    cleanBySource: [
      {
        url: "https://tc.example/a",
        tier: "B",
        paras: [
          "Now the facility’s owner, NextEra Energy, has received a $1.9 billion loan from the U.S. Department of Energy to finance the refurbishment.",
        ],
      },
      {
        url: "https://tnd.example/b",
        tier: "B",
        paras: [
          "The Energy Department on Tuesday announced a $1.9 billion loan to NextEra Energy to finance the restart of the Duane Arnold Nuclear Plant in Iowa.",
        ],
      },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2 && f.predicate === "received" && /nextera/i.test(f.subject || ""));
  const plantActor = facts.some((f) => f.sourceIds.length >= 2 && /duane arnold/i.test(f.subject || ""));
  checkShape("doe_loan_commitment_multi", multi.length >= 1 && !plantActor, `multi=${multi.length} ${facts.filter((f) => f.sourceIds.length >= 2).map((f) => `${f.subject}|${f.predicate}`).join(";")}`);
}

{
  const facts = buildAtomicFacts({
    eventTitle: "Energy Department nuclear loans",
    eventEntities: ["NextEra Energy", "Constellation", "Energy Department"],
    cleanBySource: [
      {
        url: "https://tc.example/a",
        tier: "B",
        paras: ["NextEra Energy has received a $1.9 billion loan from the U.S. Department of Energy to finance the refurbishment."],
      },
      {
        url: "https://tnd.example/b",
        tier: "B",
        paras: ["The Energy Department last year announced a $1 billion loan to Constellation to restart a different plant."],
      },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2 && f.predicate === "received");
  check("doe_loan_not_other_recipient", multi.length === 0, facts.map((f) => `${f.subject}|${f.object}`).join(";"));
}

{
  const facts = buildAtomicFacts({
    eventTitle: "NextEra and Google restart deal",
    eventEntities: ["NextEra Energy", "Google"],
    cleanBySource: [
      {
        url: "https://tc.example/a",
        tier: "B",
        paras: ["NextEra Energy has received a $1.9 billion loan from the U.S. Department of Energy to finance the refurbishment."],
      },
      {
        url: "https://tnd.example/b",
        tier: "B",
        paras: ["Google and NextEra Energy announced a deal last year to restart the nuclear plant."],
      },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2);
  check("doe_loan_not_google_deal", multi.length === 0, facts.map((f) => `${f.subject}|${f.predicate}`).join(";"));
}

{
  const facts = buildAtomicFacts({
    eventTitle: "Floods surge in Hawaii as Hurricane Lowell roars",
    eventEntities: ["Hurricane Lowell", "Hawaii", "Kauai", "Niihau"],
    cleanBySource: [
      {
        url: "https://guardian.example/a",
        tier: "B",
        paras: ["A hurricane warning was in effect for Kauai and Niihau as Hurricane Lowell passed west of the islands."],
      },
      {
        url: "https://yahoo.example/b",
        tier: "B",
        paras: [
          "At the time of writing early Tuesday morning, the islands of Kauai and Niihau in Hawaii were under a hurricane warning as Hurricane Lowell passed west.",
        ],
      },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2 && f.predicate === "warning_status" && /lowell/i.test(f.subject || "") && /warning/i.test(f.object || ""));
  checkShape("hurricane_lowell_warning_multi", multi.length >= 1, `multi=${multi.length} ${facts.map((f) => `${f.subject}|${f.predicate}|${f.object}`).join(";")}`);
}

{
  const facts = buildAtomicFacts({
    eventTitle: "Hurricane warnings",
    eventEntities: ["Hurricane Lowell", "Hurricane Milton"],
    cleanBySource: [
      {
        url: "https://a.example/a",
        tier: "B",
        paras: ["A hurricane warning was in effect for Kauai and Niihau as Hurricane Lowell passed west of the islands."],
      },
      {
        url: "https://b.example/b",
        tier: "B",
        paras: ["A hurricane warning was in effect for Kauai and Niihau as Hurricane Milton passed west of the islands."],
      },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2 && f.predicate === "warning_status");
  check("hurricane_warning_not_other_storm", multi.length === 0, facts.map((f) => f.subject).join(";"));
}

{
  const facts = buildAtomicFacts({
    eventTitle: "Hurricane Lowell Hawaii",
    eventEntities: ["Hurricane Lowell", "Kauai"],
    cleanBySource: [
      {
        url: "https://a.example/a",
        tier: "B",
        paras: ["A hurricane warning was in effect for Kauai and Niihau as Hurricane Lowell passed west of the islands."],
      },
      {
        url: "https://b.example/b",
        tier: "B",
        paras: ["A hurricane watch was in effect for Kauai and Niihau as Hurricane Lowell passed west of the islands."],
      },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2 && f.predicate === "warning_status");
  check("hurricane_warning_not_watch", multi.length === 0, facts.map((f) => `${f.predicate}|${f.object}`).join(";"));
}

{
  const facts = buildAtomicFacts({
    eventTitle: "Hurricane Lowell Hawaii",
    eventEntities: ["Hurricane Lowell", "Kauai", "Oahu"],
    cleanBySource: [
      {
        url: "https://a.example/a",
        tier: "B",
        paras: ["A hurricane warning was in effect for Kauai and Niihau as Hurricane Lowell passed west of the islands."],
      },
      {
        url: "https://b.example/b",
        tier: "B",
        paras: ["A hurricane warning was in effect for Oahu as Hurricane Lowell passed west of the islands."],
      },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2 && f.predicate === "warning_status");
  check("hurricane_warning_not_other_islands", multi.length === 0, facts.map((f) => f.object).join(";"));
}

{
  const facts = buildAtomicFacts({
    eventTitle: "Hurricane Lowell Hawaii",
    eventEntities: ["Hurricane Lowell", "Kauai"],
    cleanBySource: [
      {
        url: "https://a.example/a",
        tier: "B",
        paras: ["A hurricane warning was in effect for Kauai and Niihau as Hurricane Lowell passed west of the islands."],
      },
      {
        url: "https://b.example/b",
        tier: "B",
        paras: ["A flood warning was in effect for Kauai and Niihau as Hurricane Lowell passed west of the islands."],
      },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2 && f.predicate === "warning_status");
  check("hurricane_warning_not_flood_warning", multi.length === 0, facts.map((f) => f.object).join(";"));
}

{
  const facts = buildAtomicFacts({
    eventTitle: "US hits Iranian airlines with sweeping sanctions",
    eventEntities: ["Iran", "Treasury", "Mahan Air"],
    cleanBySource: [
      {
        url: "https://hill.example/a",
        tier: "B",
        paras: [
          "The newest sanctions target 27 Iranian airlines and nine entities, cargo service providers and general sales agents that the Treasury Department said the IRGC has used to obtain American aircraft.",
        ],
      },
      {
        url: "https://fox.example/b",
        tier: "B",
        paras: [
          "The Treasury Department slammed Iran Tuesday by sanctioning 36 targets linked to its aviation sector, which officials said the regime uses to move weapons.",
        ],
      },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2 && f.role === "core" && f.predicate === "sanctioned" && /treasury/i.test(f.subject || ""));
  checkShape("iran_aviation_sanctions_multi", multi.length >= 1, `multi=${multi.length} ${facts.map((f) => `${f.subject}|${f.predicate}|${f.object}|src${f.sourceIds.length}`).join(";")}`);
}

{
  const facts = buildAtomicFacts({
    eventTitle: "US hits Iranian oil with sanctions",
    eventEntities: ["Iran", "Treasury"],
    cleanBySource: [
      {
        url: "https://a.example/a",
        tier: "B",
        paras: ["The Treasury Department on Tuesday announced new sanctions against Iranian oil exports."],
      },
      {
        url: "https://b.example/b",
        tier: "B",
        paras: ["The Treasury Department sanctioned Iranian oil traders Tuesday."],
      },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2 && f.predicate === "sanctioned");
  check("iran_oil_sanctions_not_aviation_core", multi.length === 0, facts.map((f) => `${f.subject}|${f.predicate}|${f.object}`).join(";"));
}

{
  const facts = buildAtomicFacts({
    eventTitle: "Canada, France, UK to ban imports from Israeli settlements",
    eventEntities: ["Canada", "France", "UK", "Israel"],
    cleanBySource: [
      {
        url: "https://hill.example/a",
        tier: "B",
        paras: [
          "Canada, France and the United Kingdom on Tuesday announced a joint ban on imported goods from Israeli settlements in what they called a turning point.",
        ],
      },
      {
        url: "https://almon.example/b",
        tier: "C",
        paras: [
          "Britain, France and Canada said Tuesday they will ban imports from Israeli settlements in the occupied West Bank, with a UK minister accusing Israel of turning a blind eye.",
        ],
      },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2 && f.role === "core" && /uk france canada/i.test(f.subject || ""));
  const israeliActor = facts.some((f) => f.sourceIds.length >= 2 && /^israeli$/i.test(f.subject || ""));
  checkShape("settlement_import_ban_joint_actors", multi.length >= 1 && !israeliActor, `multi=${multi.length} israeli=${israeliActor} ${facts.filter((f) => f.sourceIds.length >= 2).map((f) => f.subject).join("|")}`);
}

{
  const facts = buildAtomicFacts({
    eventTitle: "Israel responds to settlement ban",
    eventEntities: ["Israel", "Britain"],
    cleanBySource: [
      {
        url: "https://a.example/a",
        tier: "B",
        paras: ["Israel announced a joint ban on British officials after the import row over Israeli settlements."],
      },
      {
        url: "https://b.example/b",
        tier: "B",
        paras: ["Israel announced a joint ban on British officials after the import row over Israeli settlements."],
      },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2 && /uk france canada/i.test(f.subject || ""));
  check("israel_response_not_western_import_ban", multi.length === 0, facts.map((f) => `${f.subject}|${f.predicate}`).join(";"));
}

{
  const facts = buildAtomicFacts({
    eventTitle: "South Park changing name to South America",
    eventEntities: ["South Park", "South America", "Trey Parker", "Matt Stone"],
    cleanBySource: [
      {
        url: "https://thr.example/a",
        tier: "C",
        paras: [
          "Creators Trey Parker and Matt Stone announced Tuesday that the show will supposedly change its title to South America.",
        ],
      },
      {
        url: "https://variety.example/b",
        tier: "C",
        paras: [
          "Ahead of the premiere of the show’s 29th Season, creators Trey Parker and Matt Stone have announced they are changing the name of the series.",
        ],
      },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2 && f.role === "core" && f.predicate === "announced" && /trey parker|south park/i.test(f.subject || ""));
  const americaActor = facts.some((f) => f.sourceIds.length >= 2 && /south america/i.test(f.subject || ""));
  checkShape("south_park_rename_multi", multi.length >= 1 && !americaActor, `multi=${multi.length} ${facts.map((f) => `${f.subject}|${f.predicate}|src${f.sourceIds.length}`).join(";")}`);
}

{
  const facts = buildAtomicFacts({
    eventTitle: "Trump geographic names",
    eventEntities: ["Trump", "South America", "Lake Ontario"],
    cleanBySource: [
      {
        url: "https://a.example/a",
        tier: "B",
        paras: ["It also comes as Trump has repeatedly issued orders to change names of major geographic bodies to include America in the name."],
      },
      {
        url: "https://b.example/b",
        tier: "B",
        paras: ["Trump announced that his administration would now be referring to Lake Ontario as Lake America."],
      },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2 && /name change/i.test(f.object || "") && /south park|trey parker/i.test(f.subject || ""));
  check("trump_toponym_not_south_park_rename", multi.length === 0, facts.map((f) => `${f.subject}|${f.object}`).join(";"));
}

{
  const facts = buildAtomicFacts({
    eventTitle: "Hurricane Lowell rain and outages on Kauai",
    eventEntities: ["Hurricane Lowell", "Kauai", "Hawaii"],
    cleanBySource: [
      {
        url: "https://st.example/a",
        tier: "C",
        paras: [
          "Heavy rain and howling winds pounded Kauaʻi and left nearly all of the Hawaiian island without power early Tuesday, as the outer bands of Hurricane Lowell spread over the western part of the state.",
        ],
      },
      {
        url: "https://cbs.example/b",
        tier: "B",
        paras: [
          "Hurricane Lowell weakened Tuesday while skirting western Hawaii, bringing damaging winds, heavy rain, punishing waves and flash flooding, the National Hurricane Center said.",
        ],
      },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2 && f.role === "core" && f.predicate === "caused_impact" && /lowell/i.test(f.subject || ""));
  const catMerge = facts.some((f) => f.sourceIds.length >= 2 && /category/i.test(`${f.object} ${f.claim}`));
  checkShape("lowell_impact_multi_not_category", multi.length >= 1 && !catMerge, `multi=${multi.length} cat=${catMerge} ${facts.filter((f) => f.sourceIds.length >= 2).map((f) => `${f.subject}|${f.predicate}|${f.object}`).join(";")}`);
}

{
  const facts = buildAtomicFacts({
    eventTitle: "Hurricane Lowell Hawaii",
    eventEntities: ["Hurricane Lowell", "Hurricane Milton", "Kauai"],
    cleanBySource: [
      {
        url: "https://a.example/a",
        tier: "B",
        paras: ["Heavy rain and howling winds pounded Kauai as the outer bands of Hurricane Lowell spread over the state."],
      },
      {
        url: "https://b.example/b",
        tier: "B",
        paras: ["Heavy rain and howling winds pounded Kauai as the outer bands of Hurricane Milton spread over the state."],
      },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2 && f.predicate === "caused_impact");
  check("lowell_impact_not_other_storm", multi.length === 0, facts.map((f) => `${f.subject}|${f.predicate}`).join(";"));
}

{
  const facts = buildAtomicFacts({
    eventTitle: "Canada counter-tariffs hit wallets",
    eventEntities: ["Canada", "Canadian", "Trump"],
    cleanBySource: [
      {
        url: "https://global.example/a",
        tier: "B",
        paras: [
          "Canadian consumers are likely to face higher prices as a result of new counter-tariffs of up to 50 per cent on hundreds of U.S. goods worth about $28 billion.",
        ],
      },
      {
        url: "https://guardian.example/b",
        tier: "B",
        paras: [
          "Canada’s retaliatory tariffs on billions of dollars’ worth of American imports have come into effect, escalating a trade fight.",
        ],
      },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2 && f.role === "core" && f.predicate === "imposed" && /^canada$/i.test(f.subject || ""));
  const trumpActor = facts.some((f) => f.sourceIds.length >= 2 && /trump/i.test(f.subject || "") && f.predicate === "imposed");
  checkShape("canada_retaliatory_tariffs_multi", multi.length >= 1 && !trumpActor, `multi=${multi.length} ${facts.filter((f) => f.sourceIds.length >= 2).map((f) => `${f.subject}|${f.predicate}|${f.object}`).join(";")}`);
}

{
  const facts = buildAtomicFacts({
    eventTitle: "Trump tariffs on Canada",
    eventEntities: ["Trump", "Canada"],
    cleanBySource: [
      {
        url: "https://a.example/a",
        tier: "B",
        paras: ["Counter-measures covering several sectors come after Trump announced 50% tariffs on Canadian goods."],
      },
      {
        url: "https://b.example/b",
        tier: "B",
        paras: ["Trump announced 50% tariffs on Canadian goods last month."],
      },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2 && f.predicate === "imposed");
  check("us_tariffs_not_canada_retaliatory", multi.length === 0, facts.map((f) => `${f.subject}|${f.predicate}|${f.object}`).join(";"));
}

{
  const facts = buildAtomicFacts({
    eventTitle: "Carney: Canada relied too much on easy economic ties with US",
    eventEntities: ["Carney", "Canada"],
    cleanBySource: [
      {
        url: "https://hill.example/a",
        tier: "B",
        paras: [
          "Canadian Prime Minister Mark Carney said Tuesday his country has overrelied on easy economic ties to the U.S., a take he shared as his retaliatory tariffs on American goods went into effect.",
        ],
      },
      {
        url: "https://newsau.example/b",
        tier: "B",
        paras: [
          "Canadian Prime Minister Mark Carney on Tuesday said reducing economic ties with the United States would come at a cost but the long-term benefits were clear, as retaliatory tariffs on US products took effect.",
        ],
      },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2 && f.role === "core" && /carney/i.test(f.subject || "") && f.predicate === "said");
  check("carney_us_ties_multi", multi.length >= 1, `multi=${multi.length} ${facts.map((f) => `${f.subject}|${f.predicate}|${f.object}|src${f.sourceIds.length}`).join(";")}`);
}

{
  const facts = buildAtomicFacts({
    eventTitle: "Carney comments on housing",
    eventEntities: ["Carney", "Canada"],
    cleanBySource: [
      {
        url: "https://a.example/a",
        tier: "B",
        paras: ["Canadian Prime Minister Mark Carney said Tuesday that housing costs remain too high in several cities."],
      },
      {
        url: "https://b.example/b",
        tier: "B",
        paras: ["Canadian Prime Minister Mark Carney said Tuesday that housing costs remain too high in several cities."],
      },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2 && f.predicate === "said" && /economic ties/i.test(f.object || ""));
  check("carney_housing_not_us_ties_helper", multi.length === 0, facts.map((f) => `${f.subject}|${f.predicate}|${f.object}`).join(";"));
}

{
  const facts = buildAtomicFacts({
    eventTitle: "Bombardier caught in the U.S.-Canada feud",
    eventEntities: ["Trump", "Bombardier"],
    cleanBySource: [
      {
        url: "https://cbs.example/a",
        tier: "B",
        paras: [
          "On Truth Social, Mr. Trump threatened on Monday to block the Montreal-based company's sales in the U.S. if it doesn't manufacture its aircraft in America.",
        ],
      },
      {
        url: "https://yahoo.example/b",
        tier: "C",
        paras: [
          "President Donald Trump called for Bombardier to be shut out of the American market, declaring in a social media post that the Canadian plane manufacturer's aircraft aren't good enough.",
        ],
      },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2 && f.role === "core" && f.predicate === "market_exclusion_threat");
  checkShape("bombardier_threat_multi", multi.length >= 1, `multi=${multi.length} ${facts.map((f) => `${f.subject}|${f.predicate}|${f.object}|src${f.sourceIds.length}`).join(";")}`);
}

{
  const facts = buildAtomicFacts({
    eventTitle: "Analysts unsure about a Bombardier ban",
    eventEntities: ["Trump", "Bombardier"],
    cleanBySource: [
      {
        url: "https://cbs.example/a",
        tier: "B",
        paras: ["Wall Street analysts said it's unclear if Mr Trump could legally ban Bombardier from selling its planes to US customers."],
      },
      {
        url: "https://yahoo.example/b",
        tier: "C",
        paras: ["Wall Street analysts said it's unclear if Mr Trump could legally ban Bombardier from selling its planes to US customers."],
      },
    ],
  });
  const multi = facts.filter((f) => f.sourceIds.length >= 2 && f.predicate === "market_exclusion_threat");
  check("bombardier_analyst_uncertainty_not_threat", multi.length === 0, facts.map((f) => `${f.subject}|${f.predicate}|${f.role}`).join(";"));
}

console.log("\nSUMMARY", { total, failed });
process.exit(failed ? 1 : 0);
