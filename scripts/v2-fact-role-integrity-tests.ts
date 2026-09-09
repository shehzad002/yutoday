/**
 * Semantic role / argument-binding regressions.
 * Includes Russia/Leipzig + Green/Brighton READY failures and argument-binding cases.
 *
 * Run: npx tsx scripts/v2-fact-role-integrity-tests.ts
 */
import { buildAtomicFacts, assessFactDominance } from "../src/lib/v2/facts";
import {
  buildSemanticRoles,
  detectEvidenceType,
  validateArgumentDirection,
  assessRoleEntailment,
  rolesCompatibleForMerge,
  isCoreEligibleEvidence,
} from "../src/lib/v2/fact-roles";

type Check = { name: string; pass: boolean; detail: string };
const checks: Check[] = [];
function check(name: string, pass: boolean, detail: string) {
  checks.push({ name, pass, detail });
  console.log(pass ? "PASS" : "FAIL", name, "—", detail.slice(0, 180));
}

// Legal predicates are separate states: questioned ≠ detained ≠ arrested.
{
  const questioned = buildSemanticRoles({
    sentence: "Portuguese police questioned Bernie Ecclestone at an airport.",
    actor: "Portuguese police",
    action: "questioned",
    patient: "Bernie Ecclestone",
    location: "Portugal",
    time: null,
    numericValues: [],
  });
  const detained = buildSemanticRoles({
    sentence: "Portuguese police detained Bernie Ecclestone at an airport.",
    actor: "Portuguese police",
    action: "detained",
    patient: "Bernie Ecclestone",
    location: "Portugal",
    time: null,
    numericValues: [],
  });
  const arrested = buildSemanticRoles({
    sentence: "Portuguese police arrested Bernie Ecclestone at an airport.",
    actor: "Portuguese police",
    action: "arrested",
    patient: "Bernie Ecclestone",
    location: "Portugal",
    time: null,
    numericValues: [],
  });
  check("legal_status_questioned_not_detained", !rolesCompatibleForMerge(questioned, detained), "questioned != detained");
  check("legal_status_detained_not_arrested", !rolesCompatibleForMerge(detained, arrested), "detained != arrested");
}

// A firm future corporate commitment is an announced action, never a forecast or completed cut.
{
  const announced = buildSemanticRoles({
    sentence: "Acme announced it will cut 4,000 jobs by September 18.",
    actor: "Acme",
    action: "cut",
    patient: "4,000 jobs",
    location: null,
    time: "September 18",
    numericValues: ["4,000 jobs"],
  });
  const completed = buildSemanticRoles({
    sentence: "Acme cut 4,000 jobs in August.",
    actor: "Acme",
    action: "cut",
    patient: "4,000 jobs",
    location: null,
    time: "August",
    numericValues: ["4,000 jobs"],
  });
  check("announced_future_action_not_forecast", announced.evidenceType === "ANNOUNCED_ACTION", announced.evidenceType);
  check("announced_future_action_not_completed", !rolesCompatibleForMerge(announced, completed), `${announced.evidenceType} != ${completed.evidenceType}`);
  check(
    "temporal_bindings_do_not_conflate_announcement_and_deadline",
    announced.temporalBindings.announcementDate === undefined && announced.temporalBindings.effectiveDate === "September 18",
    JSON.stringify(announced.temporalBindings),
  );
}

// A: X accused Y → never Y accused X / Y responsible as fact
{
  const sent =
    "Germany accused Russia of responsibility for an attempted drone attack at Leipzig Airport.";
  const bad = validateArgumentDirection({
    actor: "Russia",
    action: "announced",
    patient: "measures Russia responsible attempted drone",
    target: null,
    sentence: sent,
    modality: "factual",
    evidenceType: "OBSERVED_FACT",
  });
  check("A_accusation_not_inverted_to_russia_responsible", !bad.ok, bad.reason || "");
  const good = buildSemanticRoles({
    sentence: sent,
    actor: "Germany",
    action: "accused",
    patient: "Russia",
    location: "Leipzig Airport",
    time: null,
    numericValues: [],
  });
  check(
    "A_germany_accused_russia_ok",
    good.argumentDirectionValid && good.evidenceType === "ALLEGATION",
    `dir=${good.argumentDirectionValid} type=${good.evidenceType} mod=${good.modality}`,
  );
}

// B: X denied doing Y → never X did Y
{
  const sent = "Bernie Ecclestone has denied being arrested at an airport in Portugal.";
  const roles = buildSemanticRoles({
    sentence: sent,
    actor: "Bernie Ecclestone",
    action: "arrested",
    patient: "airport Portugal",
    location: "Portugal",
    time: null,
    numericValues: [],
  });
  check(
    "B_denied_arrest_not_factual_arrest_core",
    !isCoreEligibleEvidence(roles) || roles.modality === "denied" || !roles.argumentDirectionValid,
    `mod=${roles.modality} dir=${roles.argumentDirectionValid} coreElig=${isCoreEligibleEvidence(roles)}`,
  );
}

// C: X may win → never X won
{
  const sent = "Analysts say the Greens may win the Brighton conference vote next week.";
  const dir = validateArgumentDirection({
    actor: "Greens",
    action: "won",
    patient: "Brighton conference vote",
    target: null,
    sentence: sent,
    modality: "factual",
    evidenceType: "RESULT",
  });
  check("C_modal_may_win_not_won", !dir.ok, dir.reason || "");
}

// D: police arrested X → never X arrested police
{
  const sent = "Police arrested Patrick Havas after he charged toward Amy Acton at the fair.";
  const dir = validateArgumentDirection({
    actor: "Patrick Havas",
    action: "arrested",
    patient: "Police",
    target: null,
    sentence: sent,
    modality: "factual",
    evidenceType: "RESULT",
  });
  check("D_detain_direction_not_inverted", !dir.ok, dir.reason || "expected fail");
}

// E: publication Tuesday about Monday event — date types distinct
{
  const roles = buildSemanticRoles({
    sentence:
      "The Russian Foreign Ministry announced on Monday that the consulate must cease operations by September 18.",
    actor: "Russian Foreign Ministry",
    action: "announced",
    patient: "consulate cease operations",
    location: "St Petersburg",
    time: "Monday",
    numericValues: [],
  });
  check(
    "E_announcement_vs_effective_date",
    roles.dateType === "announcementDate" || roles.dateType === "effectiveDate",
    `dateType=${roles.dateType}`,
  );
  const eff = buildSemanticRoles({
    sentence: "The German consulate in St. Petersburg must cease its operations by September 18 at the latest.",
    actor: "German consulate",
    action: "ordered",
    patient: "cease operations",
    location: "St Petersburg",
    time: "September 18",
    numericValues: ["18"],
  });
  check("E_effective_deadline_typed", eff.dateType === "effectiveDate", `dateType=${eff.dateType}`);
}

// F: multiple agencies — roles preserved (no merge opposite roles)
{
  const a = buildSemanticRoles({
    sentence: "Russia announced it is closing Germany's consulate in St. Petersburg.",
    actor: "Russia",
    action: "announced",
    patient: "Germany consulate St Petersburg",
    location: "St Petersburg",
    time: "Monday",
    numericValues: [],
  });
  const b = buildSemanticRoles({
    sentence: "Germany said it is shutting down Russia's consulate in Bonn.",
    actor: "Germany",
    action: "announced",
    patient: "Russia consulate Bonn",
    location: "Bonn",
    time: null,
    numericValues: [],
  });
  check(
    "F_opposite_agency_closures_not_merged",
    !rolesCompatibleForMerge(a, b),
    `compat=${rolesCompatibleForMerge(a, b)}`,
  );
}

// G: pronoun ambiguous antecedent → HOLD
{
  const roles = buildSemanticRoles({
    sentence: "He said the party would gain seats at the conference.",
    actor: "He",
    action: "announced",
    patient: "party gain seats",
    location: null,
    time: null,
    numericValues: [],
  });
  check("G_pronoun_coref_ambiguous", roles.coreferenceAmbiguous || !roles.argumentDirectionValid, `amb=${roles.coreferenceAmbiguous}`);
}

// H: allegation + confirmed fact → not equivalent merge
{
  const alleg = buildSemanticRoles({
    sentence: "German officials blamed Russia for sabotage at Leipzig Airport.",
    actor: "German officials",
    action: "accused",
    patient: "Russia",
    location: "Leipzig Airport",
    time: null,
    numericValues: [],
  });
  const fact = buildSemanticRoles({
    sentence: "Russia committed sabotage at Leipzig Airport according to investigators who confirmed the plot.",
    actor: "Russia",
    action: "launched",
    patient: "sabotage Leipzig Airport",
    location: "Leipzig Airport",
    time: null,
    numericValues: [],
  });
  check("H_allegation_not_merged_with_result", !rolesCompatibleForMerge(alleg, fact), "no merge");
}

// I: same entities opposite roles → no merge
{
  const a = buildSemanticRoles({
    sentence: "Germany accused Russia of the drone incident.",
    actor: "Germany",
    action: "accused",
    patient: "Russia",
    location: null,
    time: null,
    numericValues: [],
  });
  const b = buildSemanticRoles({
    sentence: "Russia accused Germany of fabricating the drone incident.",
    actor: "Russia",
    action: "accused",
    patient: "Germany",
    location: null,
    time: null,
    numericValues: [],
  });
  check("I_opposite_roles_no_merge", !rolesCompatibleForMerge(a, b), "no merge");
}

// J: true role-equivalent paraphrases → merge safely
{
  const a = buildSemanticRoles({
    sentence: "Germany accused Russia of sabotage.",
    actor: "Germany",
    action: "accused",
    patient: "Russia",
    location: null,
    time: null,
    numericValues: [],
  });
  const b = buildSemanticRoles({
    sentence: "German officials blamed Russia for sabotage.",
    actor: "Germany",
    action: "accused",
    patient: "Russia",
    location: null,
    time: null,
    numericValues: [],
  });
  // Force shared actor canonicalization for paraphrase case
  const a2 = { ...a, actor: "Germany", argumentDirectionValid: true, roleEntailment: "SUPPORTED" as const };
  const b2 = { ...b, actor: "Germany", argumentDirectionValid: true, roleEntailment: "SUPPORTED" as const };
  const compat = rolesCompatibleForMerge(a2, b2);
  check("J_role_equivalent_paraphrase_merge", compat, `compat=${compat} aDir=${a.argumentDirectionValid} bDir=${b.argumentDirectionValid} aMod=${a.modality} bMod=${b.modality}`);
}

// Russia / Leipzig READY failure — inverted multi-CORE must not pass graph
{
  const facts = buildAtomicFacts({
    cleanBySource: [
      {
        url: "https://dw.example/russia-consulate",
        tier: "B",
        title: "Russia closes German consulate",
        paras: [
          "The Russian Foreign Ministry announced on Monday that it is closing Germany's consulate in St. Petersburg.",
          "The tit-for-tat reaction comes after Germany said it is shutting down Russia's consulate in Bonn and its cultural center in Berlin.",
          "Germany recently announced those measures after it said Russia was responsible for an attempted drone attack at Leipzig Airport.",
        ],
      },
      {
        url: "https://aj.example/russia-consulate",
        tier: "B",
        title: "Russia shutters German consulate",
        paras: [
          "Moscow has ordered the closure of the German consulate in St Petersburg.",
          "Russia’s Ministry of Foreign Affairs announced on Monday that the consulate in the second city must cease operations by September 18.",
          "As it revealed the accusations, Germany ordered the closure of Russia’s consulate general in Bonn.",
        ],
      },
    ],
    eventEntities: ["Russia", "Germany", "Leipzig", "St Petersburg"],
    eventTitle: "Russia Rejects German Allegations Over Leipzig Drone Incident",
  });
  const badCore = facts.some(
    (f) =>
      f.role === "core" &&
      /russia/i.test(f.subject) &&
      /responsible/i.test(f.object + f.claim) &&
      f.semanticRoles?.modality === "factual" &&
      f.argumentDirectionValid !== false,
  );
  const dom = assessFactDominance(facts, new Set(), 2, {
    eventTitle: "Russia Rejects German Allegations Over Leipzig Drone Incident",
    eventEntities: ["Russia", "Germany", "Leipzig"],
    cleanBySource: [
      { url: "https://dw.example/russia-consulate", paras: ["The Russian Foreign Ministry announced on Monday that it is closing Germany's consulate in St. Petersburg."], title: "x" },
      { url: "https://aj.example/russia-consulate", paras: ["Moscow has ordered the closure of the German consulate in St Petersburg."], title: "x" },
    ],
  });
  check(
    "R_russia_leipzig_no_inverted_responsibility_core",
    !badCore,
    `badCore=${badCore} action=${dom.action} multi=${dom.stats.multiSupportedCoreFacts} claims=${facts
      .filter((f) => f.role === "core")
      .map((f) => f.claim)
      .join(" || ")}`,
  );
}

// Green / Brighton READY failure — Speaking/gains/Hackney junk
{
  const facts = buildAtomicFacts({
    cleanBySource: [
      {
        url: "https://guardian.example/polanski",
        tier: "B",
        title: "Polanski faces Green rival",
        paras: [
          "Zack Polanski is facing unexpected opposition from his own party in his attempt to fight the Holborn and St Pancras byelection for the Greens, with a local councillor saying he is also seeking the nomination.",
          "Hamza Chowdhury says most of his fellow Green Camden councillors back him to contest 8 October byelection.",
          "Speaking about the move to the area, he said he cycles from a flat in Hackney.",
        ],
      },
      {
        url: "https://yahoo.example/polanski",
        tier: "B",
        title: "Zack Polanski facing own party",
        paras: [
          "Green Party leadership hopeful Zack Polanski faces a rival from within his own party for Keir Starmer’s former seat.",
          "The contest comes a week before conference in Brighton.",
        ],
      },
    ],
    eventEntities: ["Polanski", "Green", "Chowdhury", "Brighton"],
    eventTitle: "Polanski faces Green rival in his pursuit of Keir Starmer’s old seat",
  });
  const speakingCore = facts.some((f) => f.role === "core" && /^Speaking\b/i.test(f.subject));
  const gainsInvented = facts.some(
    (f) => f.role === "core" && /\bgains?\b/i.test(f.claim) && !/\bgain/i.test(f.provenance?.[0]?.supportingText || ""),
  );
  const flatHackneyCore = facts.some(
    (f) => f.role === "core" && /flat/i.test(f.object) && /hackney/i.test(f.claim) && f.sourceIds.length >= 1,
  );
  check("G_green_no_speaking_core", !speakingCore, `speaking=${speakingCore}`);
  check("G_green_no_invented_gains_core", !gainsInvented, `gains=${gainsInvented}`);
  check(
    "G_green_hackney_flat_not_outcome_core",
    !flatHackneyCore || facts.every((f) => !(f.role === "core" && /flat/i.test(f.object))),
    `flatCore=${flatHackneyCore} cores=${facts.filter((f) => f.role === "core").map((f) => f.claim).join(" || ")}`,
  );
}

// Role entailment statuses
{
  const ent = assessRoleEntailment(
    {
      actor: "Germany",
      action: "accused",
      patient: "Russia",
      target: "sabotage",
      polarity: "affirmative",
      modality: "accused",
      time: null,
      location: null,
      evidenceType: "ALLEGATION",
    },
    "Germany accused Russia of sabotage at Leipzig Airport.",
  );
  check("entailment_allegation_supported", ent === "SUPPORTED", ent);
}

// A claim the article credits to someone else must stay that party's statement.
// English puts the attribution last, so reading only the opening clause reports
// "Iran launched missiles at U.S. targets" as observed fact when both sources
// only have Iranian state media saying so.
{
  const attributed = [
    "Iran has launched missiles toward U.S. targets in Jordan, Iranian state-run media said, following the latest American strikes.",
    "The suspect was arrested on Tuesday morning, police said.",
    "According to the Federal Aviation Administration, the runway reopened overnight.",
  ];
  for (const [index, sentence] of attributed.entries()) {
    const type = detectEvidenceType(sentence, "launched", "factual");
    check(
      `trailing_attribution_not_observed_fact_${index}`,
      type !== "OBSERVED_FACT" && type !== "RESULT",
      `${type} — ${sentence.slice(0, 60)}`,
    );
  }
  // The frame must be a real attribution, not any trailing comma clause.
  const plain = detectEvidenceType(
    "The runway reopened overnight, easing a backlog of delayed flights.",
    "resumed",
    "factual",
  );
  check("trailing_clause_alone_is_not_attribution", plain === "OBSERVED_FACT", plain);
}

const failed = checks.filter((c) => !c.pass).length;
console.log("\nSUMMARY", { total: checks.length, failed });
process.exit(failed ? 1 : 0);
