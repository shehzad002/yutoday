/**
 * Canonical entity surface forms.
 *
 * Honorifics, offices and generational suffixes are decoration on the same
 * referent, and a handful of nations are routinely written two ways. Removing
 * that variation lets "Secretary Lonnie Bunch III" and "Bunch", or "Britain"
 * and "the United Kingdom", resolve to one actor. It never merges distinct
 * referents: the normalised strings still have to overlap on a real name token.
 *
 * Capital-city metonymy ("Washington", "Beijing") is deliberately excluded —
 * a city is not reliably its government.
 */

const ENTITY_TITLES =
  /^(?:mr|mrs|ms|dr|sir|dame|lord|lady|prof|professor|president|vice\s+president|prime\s+minister|pm|chancellor|secretary|minister|senator|rep|representative|gov|governor|mayor|judge|justice|gen|general|col|capt|sgt|officer|king|queen|prince|princess|duke|duchess|pope|sheikh)\s+/;

const ENTITY_SUFFIX = /\s+(?:jr|sr|ii|iii|iv)$/;

export const ENTITY_ALIASES: Record<string, string> = {
  uk: "united kingdom",
  "u k": "united kingdom",
  britain: "united kingdom",
  "great britain": "united kingdom",
  "the united kingdom": "united kingdom",
  us: "united states",
  "u s": "united states",
  usa: "united states",
  america: "united states",
  "the united states": "united states",
  holland: "netherlands",
  "the netherlands": "netherlands",
};

export function canonEntity(s: string): string {
  let c = (s || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  for (let pass = 0; pass < 4; pass += 1) {
    const next = c.replace(ENTITY_TITLES, "").replace(ENTITY_SUFFIX, "").trim();
    if (next === c) break;
    c = next;
  }
  return ENTITY_ALIASES[c] || c;
}
