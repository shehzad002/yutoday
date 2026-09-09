/**
 * Page-zone provenance regressions. Run: npx tsx scripts/v2-passage-provenance-tests.ts
 * These fixtures model publisher HTML; only editorial article text is admissible.
 */
import { extractSourcePassages } from "../src/lib/source-article";
import { buildAtomicFacts } from "../src/lib/v2/facts";
import { assessFactGraphHealth } from "../src/lib/v2/fact-integrity";

type Check = { name: string; pass: boolean; detail: string };
const checks: Check[] = [];
function check(name: string, pass: boolean, detail: string) {
  checks.push({ name, pass, detail });
  console.log(pass ? "PASS" : "FAIL", name, "—", detail);
}

function body(...paragraphs: string[]) {
  return `<article><div data-article-body="true">${paragraphs.map((p) => `<p>${p}</p>`).join("")}</div></article>`;
}
const turturro = "The Zurich Film Festival will honor John Turturro with the Golden Eye Award at its 22nd edition after recognizing his career in cinema.";
const valid = "Festival organizers said the award will be presented in Zurich, where the program runs through the end of September with public screenings.";
const relatedJulianne = "Julianne Moore will receive Zurich's Golden Icon Award in a separate festival announcement for a different event.";

// A/B/G/H/J: related cards, same-topic people, nested recommendations, and anchor-only cards never become facts.
{
  const html = `${body(turturro, valid)}<p><strong>More from Variety</strong></p><ul><li><p><a href="#">${relatedJulianne}</a></p></li></ul><div class="related-content"><p>${relatedJulianne}</p></div><p><a href="#">${relatedJulianne}</a></p>`;
  const passages = extractSourcePassages(html);
  const text = passages.map((p) => p.text).join(" ");
  check("A_turturro_article_body_retained", text.includes("John Turturro"), text.slice(0, 80));
  check("B_related_person_not_extracted", !text.includes("Julianne Moore"), "related person absent");
  check("G_nested_recommendation_not_extracted", passages.every((p) => p.pageZone === "ARTICLE_BODY"), passages.map((p) => p.pageZone).join(","));
  check("H_same_entity_different_event_not_extracted", !/separate festival announcement/i.test(text), "other event absent");
  check("J_anchor_only_link_card_not_extracted", !text.includes("Golden Icon"), "link card absent");
}

// C/D: structural footer and trending containers are blocked even if they have prose paragraphs.
{
  const html = `${body(turturro, valid)}<footer><p>${relatedJulianne}</p></footer><div class="trending"><p>${relatedJulianne}</p></div>`;
  const text = extractSourcePassages(html).map((p) => p.text).join(" ");
  check("C_footer_not_extracted", !text.includes("Julianne Moore"), "footer absent");
  check("D_trending_not_extracted", !text.includes("Julianne Moore"), "trending absent");
}

// E/I: genuine editorial body evidence from two independent sources stays admissible.
{
  const a = extractSourcePassages(body(turturro, valid));
  const b = extractSourcePassages(body("Independent festival reporting confirms John Turturro will receive the Golden Eye Award in Zurich during the 22nd edition.", valid));
  check("E_article_body_accepted", a.length >= 2 && a.every((p) => p.pageZone === "ARTICLE_BODY"), String(a.length));
  check("I_second_independent_body_accepted", b.some((p) => /John Turturro/.test(p.text)), String(b.length));
}

// F: a thin shell may use explicit JSON-LD articleBody, with method preserved.
{
  const html = `<html><head><script type="application/ld+json">${JSON.stringify({ "@type": "NewsArticle", articleBody: `${turturro}\n${valid}` })}</script></head><body><main><p>Short shell.</p></main></body></html>`;
  const passages = extractSourcePassages(html);
  check("F_jsonld_article_body_accepted", passages.some((p) => p.extractionMethod === "json_ld_articleBody" && /John Turturro/.test(p.text)), passages.map((p) => p.extractionMethod).join(","));
}

// A blocked page-zone cannot be promoted into a two-source CORE, even if its prose
// is otherwise syntactically convincing.
{
  const a = "Jaguar Land Rover announced it will cut 4,000 jobs in the United Kingdom over two years.";
  const b = "Jaguar Land Rover said it will cut 4,000 jobs in the United Kingdom over the next two years.";
  const facts = buildAtomicFacts({
    cleanBySource: [
      { url: "https://independent-a.example/jlr", tier: "B", paras: [a], passages: [{ text: a, pageZone: "ARTICLE_BODY", containerType: "article", containerSelector: "article", extractionMethod: "dom_article" }] },
      { url: "https://independent-b.example/jlr", tier: "B", paras: [b], passages: [{ text: b, pageZone: "RELATED_STORY", containerType: "article", containerSelector: ".related", extractionMethod: "dom_article" }] },
    ],
    eventTitle: "Jaguar Land Rover announces job cuts in the United Kingdom",
    eventEntities: ["Jaguar Land Rover", "United Kingdom"],
  });
  const health = assessFactGraphHealth({
    facts: facts as never,
    eventPurity: { purity: 1, pass: true, contaminants: [] },
    independentSourceCount: 2,
  });
  check("provenance_gate_blocks_related_core", !health.factGraphValid && facts.every((f) => !f.sourceIds.some((u) => u.includes("independent-b"))), health.reason);
}

if (checks.some((c) => !c.pass)) process.exitCode = 1;
else console.log(`\n${checks.length}/${checks.length} passage provenance checks passed`);
