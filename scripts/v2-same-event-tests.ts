/**
 * Same-event pairing + title/fact consistency regressions (failed-six classes).
 * Run: npx tsx scripts/v2-same-event-tests.ts
 */
import { classifyStoryCountry } from "../src/lib/v2/country";
import { assessSourcePairSameEvent, assessSameEvent, buildEventSpine } from "../src/lib/v2/same-event";
import { assessTitleFactConsistency } from "../src/lib/v2/title-fact";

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

// A. Melbourne murder — same event
{
  const pair = assessSourcePairSameEvent({
    titleA: "Allen Keys pleads guilty to murdering Eva Lasrini",
    textA:
      "A 68-year-old Melbourne man Allen Keys pleaded guilty to murdering 53-year-old Eva Lasrini in Little River before attempting to board an overseas flight at Melbourne Airport on April 3.",
    titleB: "Melbourne man pleads guilty to murder before flight attempt",
    textB:
      "Allen Keys pleaded guilty to the murder of Eva Lasrini at Dandenong Magistrates Court. He tried to board a flight after the killing in Little River near Melbourne.",
    categoryHint: "crime",
  });
  check("A_melbourne_murder_same_event_pass", pair.ok, `conf=${pair.same_event_confidence} ${pair.reason}`);
}

// B. Hockey gear + honey tariffs — NOT same event
{
  const pair = assessSourcePairSameEvent({
    titleA: "Hockey gear costs surge as tariffs reshape Canadian market",
    textA:
      "Hockey equipment costs in Canada have nearly doubled. Helmets rose from $400 to $1,000 and skates from $80 to $200 amid new tariffs on sporting goods.",
    titleB: "Alberta honey producers hit by tariffs",
    textB:
      "Honey producers in Alberta say tariffs on exports to the United States are squeezing beekeepers. The Canadian honey industry faces higher costs.",
    categoryHint: "business",
  });
  check("B_hockey_honey_reject", !pair.ok, `conf=${pair.same_event_confidence} conflicts=${pair.same_event_conflicts.join(",")}`);
}

// C. Liverpool WSL match + generic WSL preview — NOT same event
{
  const pair = assessSourcePairSameEvent({
    titleA: "Liverpool Women Dominate Charlton in WSL Opener Behind Fisk’s Double",
    textA:
      "Liverpool Women beat Charlton 3-0 at the Valley in the Women’s Super League opener. Grace Fisk scored twice and Vivien Endemann added a late goal.",
    titleB: "Women’s Super League 2026-27 preview: London City Lionesses",
    textB:
      "A preview of the Women’s Super League season looks at London City Lionesses and other promoted sides. The campaign opens this weekend across England.",
    categoryHint: "sports",
  });
  check("C_liverpool_wsl_preview_reject", !pair.ok, `conf=${pair.same_event_confidence} ${pair.reason}`);
}

// C2. Same match confirmed in both — PASS
{
  const pair = assessSourcePairSameEvent({
    titleA: "Liverpool Women beat Charlton 3-0 as Fisk scores twice",
    textA:
      "Liverpool Women opened their Women’s Super League campaign with a 3-0 win over Charlton at the Valley. Grace Fisk scored twice.",
    titleB: "Fisk double fires Liverpool past Charlton in WSL",
    textB:
      "Grace Fisk scored two goals as Liverpool Women defeated newly promoted Charlton 3-0 in the Women’s Super League at the Valley.",
    categoryHint: "sports",
  });
  check("C2_liverpool_same_match_pass", pair.ok, `conf=${pair.same_event_confidence}`);
}

// D. Champions League → INTERNATIONAL
{
  const geo = classifyStoryCountry({
    title: "Champions League kicks off 36-team era as English clubs chase first title since 2023",
    description: "Premier League clubs among the 36 teams competing in UEFA Champions League.",
  });
  check("D_champions_league_intl", geo.primary === "INTL" && geo.international, JSON.stringify(geo));
}

// E. Polanski title LOST vs facts WON → contradiction
{
  const checkTitle = assessTitleFactConsistency({
    title: "Zack Polanski Loses Holborn and St Pancras Byelection as Green Party Falls Behind Labour",
    confirmedFacts: [
      {
        claim: "Zack Polanski | won | Holborn and St Pancras byelection",
        sourceIds: ["a", "b"],
        confidence: "high",
        primarySource: false,
        subject: "Zack Polanski",
        predicate: "won",
        object: "Holborn and St Pancras byelection",
        role: "core",
      },
    ],
  });
  check(
    "E_polanski_title_fact_contradiction",
    !checkTitle.ok && Boolean(checkTitle.reason?.includes("HOLD_TITLE_FACT_CONTRADICTION")),
    checkTitle.reason,
  );
}

// E2. Title won supported by facts — PASS
{
  const checkTitle = assessTitleFactConsistency({
    title: "Zack Polanski wins Holborn and St Pancras byelection",
    confirmedFacts: [
      {
        claim: "Zack Polanski | won | Holborn and St Pancras byelection",
        sourceIds: ["a", "b"],
        confidence: "high",
        primarySource: false,
        subject: "Zack Polanski",
        predicate: "won",
        object: "Holborn byelection",
        role: "core",
      },
    ],
  });
  check("E2_polanski_title_aligned_pass", checkTitle.ok, checkTitle.reason || "ok");
}

// F. Scottish NHS + datacentre — NOT same event
{
  const pair = assessSourcePairSameEvent({
    titleA: "Scottish Government unveils NHS board reduction plan",
    textA:
      "The Scottish Government confirmed plans to reduce the number of NHS health boards in Scotland from 14 to two, the most significant structural reform of the NHS in the devolution era.",
    titleB: "Hundreds at Holyrood pause Scotland datacentre boom over AI power demand",
    textB:
      "MSPs debated pausing Scotland’s datacentre boom amid concerns about AI energy use and power grid capacity around Holyrood.",
    categoryHint: "politics",
  });
  check("F_nhs_datacentre_reject", !pair.ok, `conf=${pair.same_event_confidence} conflicts=${pair.same_event_conflicts.join(",")}`);
}

// Outcome conflict between sources
{
  const pair = assessSourcePairSameEvent({
    titleA: "Polanski wins byelection in Holborn",
    textA: "Zack Polanski won the Holborn and St Pancras byelection for the Green Party.",
    titleB: "Polanski loses Holborn contest to Labour",
    textB: "Zack Polanski lost the Holborn and St Pancras byelection as Labour held the seat.",
    categoryHint: "politics",
  });
  check(
    "outcome_conflict_conflicting_facts",
    !pair.ok && (pair.reason === "CONFLICTING_FACTS" || pair.same_event_conflicts.some((c) => c.includes("won"))),
    pair.reason + " " + pair.same_event_conflicts.join(","),
  );
}

// F1 competition-only: Hamilton clash ≠ Antonelli win
{
  const pair = assessSourcePairSameEvent({
    titleA: "Lewis Hamilton claims no rules at Ferrari after Italian GP clash",
    textA: "Lewis Hamilton criticized Ferrari after a clash at the Italian Grand Prix.",
    titleB: "Antonelli wins Italian Grand Prix at Monza",
    textB: "Kimi Antonelli won the Formula 1 Italian Grand Prix for Mercedes at Monza.",
    categoryHint: "sports",
  });
  check("G_f1_competition_only_reject", !pair.ok, `conf=${pair.same_event_confidence}`);
}

// Radiohead tour coverage — same event
{
  const pair = assessSourcePairSameEvent({
    titleA: "Radiohead announce 2027 tour with shows in Australia and Japan",
    textA: "Radiohead announced a 2027 tour including arena shows in Australia and Japan.",
    titleB: "Radiohead Announce First Australian Tour in 15 Years With 16 Arena Shows",
    textB: "Radiohead will play 16 arena shows in Australia in 2027, their first Australian tour in 15 years.",
    categoryHint: "entertainment",
  });
  check("H_radiohead_tour_same_event", pair.ok, `conf=${pair.same_event_confidence}`);
}

// Signature deterministic
{
  const a = buildEventSpine({
    title: "Verstappen wins Canadian Grand Prix in Montreal",
    text: "Max Verstappen won the Formula 1 Canadian Grand Prix in Montreal on Sunday.",
    categoryHint: "sports",
  });
  const b = buildEventSpine({
    title: "Verstappen wins Canadian Grand Prix in Montreal",
    text: "Max Verstappen won the Formula 1 Canadian Grand Prix in Montreal on Sunday.",
    categoryHint: "sports",
  });
  check("signature_deterministic", a.signature === b.signature, a.signature);
}

// I. Near-duplicate human-interest diagnosis coverage
{
  const pair = assessSourcePairSameEvent({
    titleA: "BBC News presenter Maryam Moshiri reveals she has incurable blood cancer",
    textA:
      "BBC News presenter Maryam Moshiri has revealed she has been diagnosed with an incurable blood cancer.",
    titleB: "BBC News Presenter Maryam Moshiri Reveals She Has Incurable Blood Cancer",
    textB: "Maryam Moshiri, a BBC News presenter, revealed she has incurable blood cancer.",
    categoryHint: "health",
  });
  check("I_moshiri_same_event", pair.ok, `conf=${pair.same_event_confidence}`);
}

// J. Gary Oldman Bond cast — same event despite headline wording
{
  const pair = assessSourcePairSameEvent({
    titleA: "Gary Oldman Says a James Bond Has Been Picked — and He’s Hoping It’s Jack Lowden",
    textA:
      "Gary Oldman said a new James Bond has been picked and he is hoping it is Jack Lowden.",
    titleB: "Gary Oldman Claims James Bond Has Been Cast, As He Backs Jack Lowden",
    textB: "Gary Oldman claims James Bond has been cast and backs Jack Lowden for 007.",
    categoryHint: "entertainment",
  });
  check("J_gary_oldman_bond_same_event", pair.ok, `conf=${pair.same_event_confidence}`);
}

// K. Two fixtures in one league are not one event. The competition is the venue
// both share, so naming it cannot be the shared identity that admits the pair.
{
  const pair = assessSourcePairSameEvent({
    titleA: "Arsenal beat Chelsea 3-0 in the Premier League",
    textA: "Arsenal beat Chelsea 3-0 in the Premier League on Saturday.",
    titleB: "Liverpool beat Everton 2-1 in the Premier League",
    textB: "Liverpool beat Everton 2-1 in the Premier League on Saturday.",
    categoryHint: "sport",
  });
  check("K_same_league_different_fixtures_reject", !pair.ok, `conf=${pair.same_event_confidence}`);
}

{
  const pair = assessSourcePairSameEvent({
    titleA: "Arsenal beat Chelsea 3-0 in the Premier League",
    textA: "Arsenal beat Chelsea 3-0 in the Premier League on Saturday.",
    titleB: "Chelsea lose 3-0 to Arsenal in Premier League clash",
    textB: "Chelsea lost 3-0 to Arsenal in their Premier League clash on Saturday.",
    categoryHint: "sport",
  });
  check("K_same_fixture_still_matches", pair.ok, `conf=${pair.same_event_confidence}`);
}

// L. A named storm denotes one event, which shared common nouns cannot.
{
  const pair = assessSourcePairSameEvent({
    titleA: "Hurricane Lowell damages homes, knocks out power to most of Kauai",
    textA: "Hurricane Lowell damaged homes and knocked out power to most of Kauai.",
    titleB: "Hawaiian homes devastated by Hurricane Lowell",
    textB: "Homes in Hawaii were devastated by Hurricane Lowell this week.",
    categoryHint: "weather",
  });
  check("L_shared_named_storm_matches", pair.ok, `conf=${pair.same_event_confidence}`);
}

{
  const pair = assessSourcePairSameEvent({
    titleA: "Hurricane Lowell damages homes on Kauai",
    textA: "Hurricane Lowell damaged homes on Kauai.",
    titleB: "Hurricane Marco damages homes in Florida",
    textB: "Hurricane Marco damaged homes in Florida.",
    categoryHint: "weather",
  });
  check("L_different_named_storms_reject", !pair.ok, `conf=${pair.same_event_confidence}`);
}

{
  const pair = assessSourcePairSameEvent({
    titleA: "Storm damage closes roads in Kent",
    textA: "Storm damage closed several roads across Kent overnight.",
    titleB: "Storm damage shuts schools in Devon",
    textB: "Storm damage forced schools in Devon to shut on Monday.",
    categoryHint: "weather",
  });
  check("L_storm_damage_is_not_a_name", !pair.ok, `conf=${pair.same_event_confidence}`);
}

// M. An event type nobody established cannot contradict the other side. One
// stray word used to flip the type and sink a pair that agreed on everything.
{
  const shooting =
    "One killed, one injured in a Denver shooting that stemmed from a verbal altercation, police said.";
  const pair = assessSourcePairSameEvent({
    titleA: "One killed, one injured in Denver shooting that stemmed from verbal altercation",
    textA: shooting,
    titleB: "One killed, one injured in Denver shooting that stemmed from verbal altercation",
    textB: `${shooting} The mayor's office said the city is reviewing its policy.`,
    categoryHint: "crime",
  });
  check("M_stray_word_does_not_flip_type", pair.ok, `conf=${pair.same_event_confidence}`);
  check(
    "M_no_fabricated_type_mismatch",
    !pair.same_event_conflicts.some((c) => c.startsWith("type_mismatch")),
    pair.same_event_conflicts.join(",") || "none",
  );
}

console.log("\nSUMMARY", { total, failed });
process.exit(failed ? 1 : 0);
