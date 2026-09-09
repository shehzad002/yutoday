/**
 * LLM-based structured atomic-fact extraction.
 *
 * The model is used for one job only: deciding which noun phrase governs which
 * verb, and which span of text supports the result. That binding is what the
 * positional regex extractor could not do reliably — relative clauses, particle
 * verbs, nominalisations, attributions and complement clauses all defeated it.
 *
 * The model is NOT trusted. Nothing it returns becomes a fact until
 * `verifyLlmFact` has checked it back against the source text, and every claim
 * still passes the existing deterministic layers (SPO structure, entailment,
 * semantic roles, entity resolution, passage provenance, event match).
 *
 * Determinism: results are cached on disk keyed by a hash of the model and the
 * exact text. Regression suites read that cache and never touch the network, so
 * a frozen fixture always yields the same facts.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { v2CompleteJson } from "./mistral";
import { controlledFamilyIds } from "./predicate-families";

export type LlmAtomicFact = {
  subject: string;
  predicate: string;
  /** Canonical family the surface verb belongs to, chosen from the controlled set. */
  family?: string;
  object: string;
  /** Verbatim span from the article that supports the claim. */
  evidence: string;
  date?: string | null;
  location?: string | null;
  quantity?: string | null;
  /** How the claim is presented: a completed act, an announcement, a forecast… */
  modality?: string | null;
  /** Who the article attributes the claim to, when it is attributed. */
  attributedTo?: string | null;
  confidence?: number;
};

const CACHE_DIR = join(process.cwd(), "growth/v2/llm-cache");
const memory = new Map<string, LlmAtomicFact[]>();
const pending = new Set<string>();

/**
 * Extraction runs on its own model setting so the binding quality this layer
 * depends on is not coupled to whatever the writer is configured to use.
 */
export function extractionModel(): string {
  return process.env.V2_EXTRACT_MODEL || "mistral-medium-latest";
}

function cacheKey(text: string): string {
  return createHash("sha1")
    .update(`${extractionModel()}\u0000${PROMPT_VERSION}\u0000${text}`)
    .digest("hex");
}

/** Bump when the prompt changes so stale extractions are not replayed. */
const PROMPT_VERSION = "v5";

const SYSTEM = `You extract atomic factual claims from news article text.

Extract the main claim of EVERY sentence that reports something happening, including short ones. A sentence with a clear actor and a clear action always yields a fact.

Rules:
- Extract only claims the article itself asserts. Never infer, combine or add anything.
- The subject must be a named person, organisation, place or body — a few words, no "of"/"from" phrases. If the actor is only a description, skip the claim.
- Qualifiers must come from the same sentence as the evidence. Use null otherwise.
- When several actors do the same thing ("Britain, France and Canada announced a ban"), emit one fact per actor, each with the same predicate, object and evidence.
- "object" is never empty. When the verb takes no direct object, use the phrase from the same sentence that completes the action — the post or role left, the place, the counterparty, or the stated circumstance. "Lonnie Bunch is stepping down after a challenging year" gives object "after a challenging year".
- The subject must be the actual grammatical agent of the verb.
  * In "Jim Geoghan, who co-created The Suite Life of Zack & Cody, died Sunday" the subject is "Jim Geoghan", never the show.
  * In "According to the rule book, the score is final" there is no actor; skip it.
  * In "The Smithsonian said he would leave the post" the leaver is the person, not the Smithsonian; if the person is not named in this sentence, skip it.
- Never take a subject, verb or object from inside quotation marks.
- Keep phrasal verbs whole: "struck back at" is retaliation, not a strike.
- Use the article's own wording. Every word of subject, predicate and object must appear in the evidence sentence.
- "evidence" must be one sentence copied EXACTLY from the input, character for character.
- modality: "completed" for something that happened, "announced" for something stated or promised, "planned" for future intent, "forecast" for prediction, "alleged" for accusation or claim.
- attributedTo: the named speaker or body the article credits, else null.
- Skip headings, navigation, bylines, promotional text and anything that is not a factual claim.
- "predicate" is the verb exactly as the article writes it, including its particle ("struck back at", "took effect", "stepped down").
- "family" is which canonical action that verb expresses, chosen from this list and nothing else:
FAMILY_LIST
  Pick the family by meaning, not by wording: "slapped tariffs on" is imposed, "battered the coast" is battered, "green-lit" is approved, "walked away from" is withdrew. If no family fits the meaning, use null and the claim will be dropped.

Reply with JSON only: {"facts":[{"subject","predicate","family","object","evidence","date","location","quantity","modality","attributedTo","confidence"}]}`;

function systemPrompt(): string {
  return SYSTEM.replace("FAMILY_LIST", controlledFamilyIds().join(", "));
}

function readDisk(key: string): LlmAtomicFact[] | null {
  const file = join(CACHE_DIR, `${key}.json`);
  if (!existsSync(file)) return null;
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8")) as { facts: LlmAtomicFact[] };
    return Array.isArray(parsed.facts) ? parsed.facts : null;
  } catch {
    return null;
  }
}

function writeDisk(key: string, facts: LlmAtomicFact[], text: string) {
  mkdirSync(dirname(join(CACHE_DIR, `${key}.json`)), { recursive: true });
  writeFileSync(
    join(CACHE_DIR, `${key}.json`),
    JSON.stringify({ text, facts }, null, 1),
  );
}

/**
 * Cached extraction for one article's text. Synchronous by design: every
 * existing caller of `buildAtomicFacts` is synchronous, so network work happens
 * up front in `primeLlmExtraction`. A miss yields null and the caller holds
 * rather than guessing.
 */
export function llmFactsCached(text: string): LlmAtomicFact[] | null {
  const key = cacheKey(text);
  const hit = memory.get(key);
  if (hit) return hit;
  const disk = readDisk(key);
  if (disk) {
    memory.set(key, disk);
    return disk;
  }
  // Recording mode notes what still needs fetching so a later async pass can
  // fill the cache and the suite can replay offline.
  if (process.env.V2_LLM_RECORD === "1") pending.add(text);
  return null;
}

export function pendingLlmTexts(): string[] {
  return [...pending];
}

export function clearPendingLlmTexts() {
  pending.clear();
}

// A recording run reports its misses even when the suite it is embedded in
// exits early on a failed assertion.
if (process.env.V2_LLM_RECORD === "1" && process.env.V2_LLM_PENDING_FILE) {
  process.on("exit", () => {
    if (!pending.size) return;
    const file = process.env.V2_LLM_PENDING_FILE as string;
    const prior: string[] = existsSync(file)
      ? (JSON.parse(readFileSync(file, "utf8")) as string[])
      : [];
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify([...new Set([...prior, ...pending])]));
  });
}

function coerceFacts(json: unknown): LlmAtomicFact[] {
  const facts = (json as { facts?: unknown })?.facts;
  if (!Array.isArray(facts)) return [];
  const out: LlmAtomicFact[] = [];
  for (const raw of facts) {
    if (!raw || typeof raw !== "object") continue;
    const f = raw as Record<string, unknown>;
    const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
    const subject = str(f.subject);
    const family = str(f.family);
    const predicate = str(f.predicate);
    const object = str(f.object);
    const evidence = str(f.evidence);
    if (!subject || !predicate || !object || !evidence) continue;
    out.push({
      subject,
      predicate,
      family: family || undefined,
      object,
      evidence,
      date: str(f.date) || null,
      location: str(f.location) || null,
      quantity: str(f.quantity) || null,
      modality: str(f.modality) || null,
      attributedTo: str(f.attributedTo) || null,
      confidence: typeof f.confidence === "number" ? f.confidence : undefined,
    });
  }
  return out;
}

/** Fetch and cache extractions for texts that are not cached yet. */
export async function primeLlmExtraction(texts: string[]): Promise<{
  requested: number;
  fetched: number;
  failed: number;
}> {
  let fetched = 0;
  let failed = 0;
  const unique = [...new Set(texts.filter((t) => t.trim().length >= 40))];
  const missing = unique.filter((t) => !llmFactsCached(t));
  for (const text of missing) {
    const result = await v2CompleteJson(
      `Article text:\n\n${text.slice(0, 6000)}`,
      systemPrompt(),
      0,
      extractionModel(),
    );
    if (!result) {
      failed += 1;
      continue;
    }
    const facts = coerceFacts(result.json);
    const key = cacheKey(text);
    memory.set(key, facts);
    writeDisk(key, facts, text);
    fetched += 1;
  }
  return { requested: unique.length, fetched, failed };
}
