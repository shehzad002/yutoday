export type Region = {
  slug: string;
  label: string;
  country: string;
  queries: string[];
  description: string;
};

export const REGIONS: Region[] = [
  {
    slug: "united-states",
    label: "United States",
    country: "US",
    queries: ["breaking news", "latest news United States"],
    description: "Live headlines from across the United States.",
  },
  {
    slug: "canada",
    label: "Canada",
    country: "CA",
    queries: ["breaking news Canada", "latest news Canada"],
    description: "Live headlines from Canada.",
  },
  {
    slug: "united-kingdom",
    label: "United Kingdom",
    country: "GB",
    queries: ["breaking news UK", "latest news United Kingdom", "breaking news Britain"],
    description: "Live headlines from England, Scotland, Wales, and Northern Ireland.",
  },
  {
    slug: "europe",
    label: "Europe",
    country: "DE",
    queries: ["breaking news Europe", "latest news Europe Germany France Italy Spain"],
    description: "Live headlines from across Europe.",
  },
  {
    slug: "middle-east",
    label: "Middle East",
    country: "AE",
    queries: ["breaking news Middle East", "latest news Middle East", "breaking news Gulf"],
    description: "Live headlines from the Middle East and Gulf.",
  },
  {
    slug: "asia",
    label: "Asia",
    country: "JP",
    queries: ["breaking news Asia India Japan Korea", "latest news Asia"],
    description: "Live headlines from across Asia.",
  },
  {
    slug: "australia",
    label: "Australia",
    country: "AU",
    queries: ["breaking news Australia", "latest news Australia"],
    description: "Live headlines from Australia and Oceania.",
  },
  {
    slug: "africa",
    label: "Africa",
    country: "ZA",
    queries: ["breaking news Africa South Africa Nigeria Kenya", "latest news Africa"],
    description: "Live headlines from across Africa.",
  },
];

const UK_STORY =
  /\b(uk|u\.k\.|united kingdom|britain|british|england|english|scotland|scottish|wales|welsh|northern ireland|london|manchester|birmingham|bbc|downing street|keir starmer|westminster|nhs)\b/i;

const ME_STORY =
  /\b(middle east|gulf|israel|israeli|iran|iranian|saudi|qatar|qatari|dubai|abu dhabi|uae|emirates|iraq|iraqi|syria|syrian|yemen|yemeni|lebanon|lebanese|jordan|gaza|palestine|palestinian|hamas|hezbollah|tehran|riyadh|jerusalem|west bank|bahrain|kuwait|oman|egypt|egyptian|cairo|turkey|turkish|ankara)\b/i;

export function looksLikeUkStory(text: string) {
  return UK_STORY.test(text);
}

export function looksLikeMeStory(text: string) {
  return ME_STORY.test(text);
}

export function regionFromCountry(country: string) {
  const code = country.toUpperCase();
  if (code === "US") return "united-states";
  if (code === "CA") return "canada";
  if (code === "GB") return "united-kingdom";
  if (["DE", "FR", "IE", "IT", "ES", "NL", "BE", "CH", "AT", "PL", "SE", "NO", "DK"].includes(code)) {
    return "europe";
  }
  if (["AE", "SA", "QA", "KW", "BH", "OM", "IQ", "IR", "IL", "JO", "LB", "SY", "YE", "PS", "EG", "TR"].includes(code)) {
    return "middle-east";
  }
  if (["JP", "IN", "KR", "ID", "HK", "SG", "CN", "TW", "PH", "MY", "TH", "VN", "PK", "BD"].includes(code)) {
    return "asia";
  }
  if (["AU", "NZ"].includes(code)) return "australia";
  if (["ZA", "NG", "KE", "GH", "ET", "MA", "TZ", "UG"].includes(code)) return "africa";
  return inferRegion(country);
}

/** Extra country desks rotated through Google News / GDELT. */
export const REGION_EXTRA: { country: string; query: string; region: string }[] = [
  { country: "GB", query: "breaking news UK", region: "united-kingdom" },
  { country: "DE", query: "breaking news", region: "europe" },
  { country: "FR", query: "breaking news", region: "europe" },
  { country: "AE", query: "breaking news Middle East", region: "middle-east" },
  { country: "SA", query: "breaking news", region: "middle-east" },
  { country: "IL", query: "breaking news", region: "middle-east" },
  { country: "EG", query: "breaking news", region: "middle-east" },
  { country: "IN", query: "breaking news", region: "asia" },
  { country: "KR", query: "breaking news", region: "asia" },
  { country: "ID", query: "breaking news", region: "asia" },
  { country: "HK", query: "breaking news", region: "asia" },
  { country: "NZ", query: "breaking news", region: "australia" },
  { country: "ZA", query: "breaking news Nigeria Kenya Ghana", region: "africa" },
  { country: "US", query: "breaking news Africa Ethiopia Egypt Morocco", region: "africa" },
];

export function getRegion(slug: string) {
  return REGIONS.find((region) => region.slug === slug);
}

export function inferRegion(text: string) {
  const value = text.toLowerCase();
  if (/\b(canada|canadian|ottawa|toronto|trudeau|quebec|ontario)\b/.test(value)) {
    return "canada";
  }
  if (looksLikeUkStory(value)) {
    return "united-kingdom";
  }
  if (looksLikeMeStory(value)) {
    return "middle-east";
  }
  if (
    /\b(europe|european|eu |paris|berlin|germany|france|italy|spain|brussels)\b/.test(
      value,
    )
  ) {
    return "europe";
  }
  if (
    /\b(asia|asian|china|chinese|japan|india|korea|singapore|indonesia|philippines|taiwan|hong kong)\b/.test(
      value,
    )
  ) {
    return "asia";
  }
  if (/\b(australia|australian|sydney|melbourne|zealand|oceania)\b/.test(value)) {
    return "australia";
  }
  if (
    /\b(africa|african|nigeria|kenya|ghana|south africa|ethiopia|morocco)\b/.test(value)
  ) {
    return "africa";
  }
  return "united-states";
}
