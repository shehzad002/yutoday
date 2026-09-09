/**
 * Permanent frozen fixtures for the general shared-CORE recall classes recovered
 * in the open-vocabulary pass, plus the precision guards that must hold as recall
 * widens. Inputs are frozen text — never the live web.
 *
 * Run: npx tsx scripts/v2-shared-core-recall-tests.ts
 */
import { assessFactDominance, buildAtomicFacts, type AtomicFact } from "../src/lib/v2/facts";
import { countIndependentSources } from "../src/lib/v2/syndication";
import { extractNumericBinding, numericConflict } from "../src/lib/v2/fact-integrity";

let failed = 0;
let total = 0;
function check(name: string, ok: boolean, detail?: string) {
  total += 1;
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed += 1;
}

function extract(input: {
  title: string;
  entities: string[];
  a: string[];
  b?: string[];
}): AtomicFact[] {
  const cleanBySource = [
    { url: "https://source-a.example/story", tier: "B" as const, title: "A", paras: input.a },
    ...(input.b ? [{ url: "https://source-b.example/story", tier: "B" as const, title: "B", paras: input.b }] : []),
  ];
  const facts = buildAtomicFacts({
    cleanBySource,
    eventTitle: input.title,
    eventEntities: input.entities,
  });
  assessFactDominance(facts, new Set(), cleanBySource.length);
  return facts;
}

const multiCore = (facts: AtomicFact[]) => facts.filter((f) => f.role === "core" && f.sourceIds.length >= 2);
const describe = (facts: AtomicFact[]) =>
  facts.map((f) => `${f.role}:${f.subject}|${f.predicate}|${f.object}@${f.sourceIds.length}`).join(" || ");

// ---------------------------------------------------------------------------
// RECALL: one canonical family per differently worded pair
// ---------------------------------------------------------------------------

// Class: PREDICATE_EQUIVALENCE — impose / introduce are the same action family.
{
  const facts = extract({
    title: "Canada imposes retaliatory tariffs on US goods",
    entities: ["Canada"],
    a: ["Canada imposed retaliatory tariffs on a range of American goods on Tuesday, the finance ministry said."],
    b: ["Canada introduced counter-tariffs on American goods on Tuesday in response to the US measures."],
  });
  const hits = multiCore(facts);
  check(
    "family_impose_equals_introduce",
    hits.some((f) => f.predicate === "imposed"),
    describe(hits) || describe(facts),
  );
}

// Class: CLAIM_EXTRACTION — "step down" / "retire" had no predicate at all.
{
  const facts = extract({
    title: "Lonnie Bunch to retire from Smithsonian leadership",
    entities: ["Lonnie Bunch", "Smithsonian"],
    a: ["Lonnie Bunch is stepping down from the leadership of the Smithsonian Institution, the museum group said."],
    b: ["Lonnie Bunch will retire from the leadership of the Smithsonian Institution at the end of the year."],
  });
  const hits = multiCore(facts);
  check(
    "family_step_down_equals_retire",
    hits.some((f) => f.predicate === "stepping_down" && /bunch/i.test(f.subject)),
    describe(hits) || describe(facts),
  );
}

// Class: CLAIM_EXTRACTION — court filings had no predicate at all.
{
  const facts = extract({
    title: "LIV Golf League files for bankruptcy protection",
    entities: ["LIV Golf"],
    a: ["LIV Golf has filed for bankruptcy protection in the United States with at least $45m owed to players."],
    b: ["LIV Golf filed a Chapter 11 petition in the United States, court documents showed."],
  });
  const hits = multiCore(facts);
  check("family_filed_bankruptcy", hits.some((f) => f.predicate === "filed"), describe(hits) || describe(facts));
}

// Class: ENTITY_NORMALIZATION — Britain and the United Kingdom are one actor.
{
  const facts = extract({
    title: "Britain imposes sanctions on Iranian airline",
    entities: ["Britain"],
    a: ["Britain imposed sanctions on the Iranian airline on Tuesday, the foreign office said."],
    b: ["The United Kingdom imposed sanctions on the Iranian airline on Tuesday."],
  });
  const hits = multiCore(facts);
  check("entity_alias_britain_uk", hits.length >= 1, describe(hits) || describe(facts));
}

// Class: MAX_COMMON_CLAIM — announcement of an action reduces to the announcement.
{
  const facts = extract({
    title: "Britain to ban imports from Israeli settlements",
    entities: ["Britain"],
    a: ["Britain announced on Tuesday that it would ban imports of goods from Israeli settlements."],
    b: ["Britain said goods from Israeli settlements would no longer be allowed into the country."],
  });
  const hits = multiCore(facts);
  check(
    "announcement_of_action_projects_to_announced",
    hits.length >= 1 && hits.every((f) => f.predicate === "announced" || f.predicate === "banned"),
    describe(hits) || describe(facts),
  );
  check(
    "announcement_of_action_never_claims_completed_ban",
    !hits.some((f) => f.predicate === "banned" && f.semanticRoles?.evidenceType === "RESULT"),
    describe(hits),
  );
}

// ---------------------------------------------------------------------------
// PRECISION: guards that must survive the wider vocabulary
// ---------------------------------------------------------------------------

// A later proper noun must never steal the actor slot of the verb.
{
  const facts = extract({
    title: "Lonnie Bunch to retire from Smithsonian leadership",
    entities: ["Lonnie Bunch", "Smithsonian"],
    a: [
      "Lonnie Bunch is stepping down after a challenging year in which President Donald Trump has been pushing to reshape how US history is portrayed.",
    ],
  });
  check(
    "preverbal_actor_not_stolen_by_later_entity",
    !facts.some((f) => f.role === "core" && /trump/i.test(f.subject) && f.predicate === "stepping_down"),
    describe(facts),
  );
  check(
    "preverbal_actor_binds_grammatical_subject",
    facts.some((f) => /bunch/i.test(f.subject) && f.predicate === "stepping_down"),
    describe(facts),
  );
}

// Agentless passive names a patient, not an actor.
{
  const facts = extract({
    title: "Imports of settlement goods banned",
    entities: ["Israeli settlements"],
    a: ["Goods from Israeli settlements were banned from sale last week, according to the trade register."],
  });
  check(
    "agentless_passive_produces_no_actor_core",
    !facts.some((f) => f.role === "core" && f.predicate === "banned"),
    describe(facts),
  );
}

// An announced intention and a completed act are different facts.
{
  const facts = extract({
    title: "Jaguar Land Rover job cuts",
    entities: ["Jaguar Land Rover"],
    a: ["Jaguar Land Rover announced it will cut 4,000 jobs in the United Kingdom over two years."],
    b: ["Jaguar Land Rover cut 4,000 jobs in the United Kingdom last year, filings showed."],
  });
  const hits = multiCore(facts);
  check(
    "announced_intent_not_merged_with_completed_action",
    hits.length === 0,
    describe(hits) || "no multi-core",
  );
}

// Opposed outcomes live in separate families and can never merge.
{
  const facts = extract({
    title: "Regulator decision on the merger",
    entities: ["The Regulator"],
    a: ["The Regulator approved the merger on Tuesday after a lengthy review."],
    b: ["The Regulator rejected the merger on Tuesday after a lengthy review."],
  });
  check("approved_never_merges_with_rejected", multiCore(facts).length === 0, describe(facts));
}

{
  const facts = extract({
    title: "Central bank rate decision",
    entities: ["The Central Bank"],
    a: ["The Central Bank raised rates by a quarter point on Tuesday."],
    b: ["The Central Bank lowered rates by a quarter point on Tuesday."],
  });
  check("raised_never_merges_with_lowered", multiCore(facts).length === 0, describe(facts));
}

{
  const facts = extract({
    title: "Border operations",
    entities: ["The Ministry"],
    a: ["The Ministry suspended all border crossings on Tuesday."],
    b: ["The Ministry resumed all border crossings on Tuesday."],
  });
  check("suspended_never_merges_with_resumed", multiCore(facts).length === 0, describe(facts));
}

// Different actors performing the same action are different facts.
{
  const facts = extract({
    title: "Retirement at the Smithsonian",
    entities: ["Smithsonian"],
    a: ["Lonnie Bunch is stepping down from the leadership of the Smithsonian Institution."],
    b: ["Anthea Hartig is stepping down from the leadership of the Smithsonian Institution."],
  });
  check(
    "different_actors_same_action_not_merged",
    multiCore(facts).length === 0,
    describe(facts),
  );
}

// A relative clause describes the subject; the title inside it is not the actor.
{
  const facts = extract({
    title: "Jim Geoghan dies at 79",
    entities: ["Jim Geoghan"],
    a: [
      "Jim Geoghan, who co-created and executive produced the Disney Channel's touchstone sitcom The Suite Life of Zack & Cody, died Sunday, September 7, in Los Angeles. He was 79.",
    ],
    b: [
      "Jim Geoghan, the co-creator of The Suite Life of Zack & Cody, died Sunday, September 7, in Los Angeles at the age of 79.",
    ],
  });
  const hits = multiCore(facts);
  check(
    "relative_clause_does_not_steal_actor",
    hits.length === 1 && /^Jim Geoghan$/.test(hits[0].subject),
    describe(hits) || describe(facts),
  );
}

// Anonymous collectives may report a claim but can never anchor a CORE fact.
{
  const facts = extract({
    title: "LIV Golf bankruptcy",
    entities: ["LIV Golf"],
    a: ["Sources said the contracts from the previous iteration of LIV Golf would finish at the end of the season."],
    b: ["Sources said the contracts from the previous iteration of LIV Golf run to the end of the season."],
  });
  check(
    "anonymous_sources_never_core",
    multiCore(facts).length === 0,
    describe(facts),
  );
}

// Section subheads survive boilerplate stripping but assert nothing.
{
  const facts = extract({
    title: "Bombardier and US tariffs",
    entities: ["Bombardier"],
    a: ["SELLING BOMBARDIER IN THE UNITED STATES OF AMERICA", "Bombardier shares fell roughly 3% on Tuesday."],
    b: ["SELLING BOMBARDIER IN THE UNITED STATES OF AMERICA", "Bombardier shares fell roughly 3% on Tuesday."],
  });
  check(
    "shouted_subhead_never_extracted",
    !facts.some((f) => /UNITED/.test(f.subject) || /UNITED/.test(f.object)),
    describe(facts),
  );
}

// An object is read from the text after the predicate, never sliced by offset:
// slicing by subject length once produced "tatement Monday" from "a statement".
{
  const sentence =
    "In a statement Monday following Mr Trump's post, the State Department said it uses Bombardier planes to conduct surveillance flights.";
  const facts = extract({
    title: "State Department aircraft",
    entities: ["Bombardier"],
    a: [sentence],
  });
  const token = (w: string) => w.toLowerCase().replace(/^[^a-z0-9$£]+|[^a-z0-9%]+$/gi, "");
  const words = new Set(sentence.split(/\s+/).map(token).filter(Boolean));
  const orphan = facts.flatMap((f) =>
    f.object.split(/\s+/).map(token).filter((w) => w && !words.has(w)),
  );
  check("object_never_sliced_mid_word", orphan.length === 0, orphan.join(",") || describe(facts));
}

// The aggregator's own brand as a publisher name must not mint an independent
// family: a Deadline story mirrored on Yahoo News UK is one witness, not two.
{
  const counted = countIndependentSources([
    { url: "https://deadline.com/2026/09/bruce-davis-dead-ampas-chief-executive-1237070322/", name: "deadline.com" },
    { url: "https://uk.news.yahoo.com/bruce-davis-dies-longtime-academy-192958062.html", name: "Yahoo News UK" },
  ]);
  check(
    "aggregator_brand_is_never_an_independent_publisher",
    counted.independentSourceCount === 1 && counted.syndicatedSourceCount === 1,
    JSON.stringify(counted),
  );
}

// Wire copy carried by two outlets is one witness, however different the hosts.
{
  const counted = countIndependentSources([
    { url: "https://www.localpaper.com/story/tariffs", name: "Local Paper", text: "(AP) — Canada imposed counter-tariffs on American goods on Tuesday." },
    { url: "https://www.otherpaper.com/news/tariffs", name: "Other Paper", text: "Associated Press — Canada imposed counter-tariffs on American goods on Tuesday." },
  ]);
  check(
    "republished_wire_copy_is_one_family",
    counted.independentSourceCount === 1,
    JSON.stringify(counted),
  );
}

// Regional mirrors of one aggregator are one source, never two independent ones.
{
  const counted = countIndependentSources([
    { url: "https://ca.news.yahoo.com/jim-geoghan-dies-suite-life-211102277.html", name: "ca.news.yahoo.com" },
    { url: "https://uk.news.yahoo.com/jim-geoghan-creator-suite-life-200042312.html", name: "uk.news.yahoo.com" },
  ]);
  check(
    "yahoo_regional_mirrors_are_one_family",
    counted.independentSourceCount === 0 && counted.syndicatedSourceCount === 2,
    JSON.stringify(counted),
  );
}

// A named publisher behind an aggregator still counts as itself.
{
  const counted = countIndependentSources([
    { url: "https://news.google.com/rss/articles/abc", name: "BBC" },
    { url: "https://www.theguardian.com/world/2026/sep/08/story", name: "The Guardian" },
  ]);
  check(
    "named_publisher_behind_aggregator_still_counts",
    counted.independentSourceCount === 2,
    JSON.stringify(counted),
  );
}

// A verb inside someone's quoted words is not the reporter's assertion.
{
  const facts = extract({
    title: "NCAA declines to overturn Michigan result",
    entities: ["NCAA"],
    a: [
      'The NCAA, citing its official football rules, told CNN, "When the referee declares that the game is ended, the score is final."',
    ],
    b: [
      'The NCAA, citing its official football rules, told reporters, "When the referee declares that the game is ended, the score is final."',
    ],
  });
  check(
    "predicate_inside_quotation_never_extracted",
    !facts.some((f) => f.predicate === "scored_or_defeated"),
    describe(facts),
  );
}

// "The Smithsonian said he would leave" reports someone else's departure.
{
  const facts = extract({
    title: "Smithsonian secretary to retire",
    entities: ["Smithsonian", "Lonnie Bunch"],
    a: ["The Smithsonian said he would leave the post at the end of the year."],
    b: ["The Smithsonian said he would leave his post at the end of the year."],
  });
  check(
    "organisation_never_inherits_personal_pronoun",
    !facts.some((f) => f.role === "core" && /smithsonian/i.test(f.subject) && f.predicate === "stepping_down"),
    describe(facts),
  );
}

// The particle reverses the sense: striking back at a policy is not an attack.
{
  const facts = extract({
    title: "Canada retaliates over US tariffs",
    entities: ["Canada"],
    a: ["Canada struck back at US President Donald Trump on Tuesday with tariffs on American goods."],
    b: ["Canada retaliated against US President Donald Trump on Tuesday with tariffs on American goods."],
  });
  check(
    "struck_back_is_retaliation_not_attack",
    !facts.some((f) => f.predicate === "launched"),
    describe(facts),
  );
}

// A determiner in front of the form makes it a noun, and the attributed rule
// book is not an actor.
{
  const facts = extract({
    title: "MAC urges NCAA to recognise Western Michigan",
    entities: ["NCAA", "Western Michigan"],
    a: [
      "According to the NCAA Football Rules Book, the team with the most points at the end of the game is the winner and the score is final when the referee declares the game has ended.",
    ],
    b: [
      "Under the NCAA Football Rules Book, the team with the most points at the end of the game is the winner and the score is final once the referee declares the game has ended.",
    ],
  });
  check(
    "nominalised_verb_is_not_a_predicate",
    !facts.some((f) => f.predicate === "scored_or_defeated"),
    describe(facts),
  );
}

// A speech-act noun as the whole object asserts nothing.
{
  const facts = extract({
    title: "Small plane missing off the Bahamas",
    entities: ["Miami Executive Airport"],
    a: ["Miami Executive Airport said in a statement."],
    b: ["Miami Executive Airport said in a statement."],
  });
  check(
    "vacuous_speech_act_object_never_core",
    !facts.some((f) => /^statement$/i.test(f.object)),
    describe(facts),
  );
}

// NUMERIC SCOPING: unrelated measures of one entity are not contradictions,
// but the same measure at two values still is.
{
  const bind = (sentence: string, subject: string, values: string[]) =>
    ({
      subject,
      predicate: "imposed",
      object: "tariffs on American goods",
      entityCanonical: subject.toLowerCase(),
      numericBinding: extractNumericBinding(sentence, subject, values),
    }) as any;

  const rate = bind("Canada imposed 25% tariffs on American goods.", "Canada", ["25%"]);
  const packageSize = bind("Canada imposed tariffs on $20 billion of American goods.", "Canada", [
    "$20 billion",
  ]);
  check(
    "rate_and_package_size_are_not_a_conflict",
    numericConflict(rate, packageSize) === null,
    String(numericConflict(rate, packageSize)),
  );

  const otherRate = bind("Canada imposed 30% tariffs on American goods.", "Canada", ["30%"]);
  check(
    "same_measure_different_value_still_conflicts",
    numericConflict(rate, otherRate) !== null,
    String(numericConflict(rate, otherRate)),
  );

  const year = bind("Israel has occupied the territory since the 1967 war.", "Israel", ["1967"]);
  const count = bind("Twelve countries signed the statement.", "Israel", ["12"]);
  check(
    "calendar_year_is_never_a_quantity",
    numericConflict(year, count) === null && year.numericBinding === null,
    String(numericConflict(year, count)),
  );
}

console.log("\nSUMMARY", { total, failed });
if (failed) process.exit(1);
