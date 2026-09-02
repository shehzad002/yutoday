export const SITE_NAME = "YuToday";
export const SITE_DOMAIN = "yutoday.com";
export const SITE_TAGLINE = "Watch the latest news, updated as stories break.";
export const SITE_DESCRIPTION =
  "YuToday is a video-style newsroom for world, politics, business, technology, sports, and more. Watch briefings, browse channels, and catch what matters now.";
export const SITE_STAFF = "YuToday Staff";
export const CONTACT_EMAIL = "tips@yutoday.com";

export function getSiteUrl() {
  const explicit = process.env.SITE_URL?.replace(/\/$/, "");
  if (explicit) return explicit;
  const vercelHost =
    process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  if (vercelHost) return `https://${vercelHost.replace(/^https?:\/\//, "")}`;
  return "https://yutoday.com";
}

export const PUBLISHER = {
  name: SITE_NAME,
  email: CONTACT_EMAIL,
  sameAs: [] as string[],
};
