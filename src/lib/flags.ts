function truthy(value: string | undefined, fallback: boolean) {
  if (value == null || value.trim() === "") return fallback;
  return /^(1|true|yes|on)$/i.test(value.trim());
}

export function googleNewsEnabled() {
  return truthy(process.env.GOOGLE_NEWS_RSS_ENABLED, true);
}

export function publisherRssEnabled() {
  return truthy(process.env.PUBLISHER_RSS_ENABLED, true);
}

export function gdeltEnabled() {
  return truthy(process.env.GDELT_ENABLED, true);
}
