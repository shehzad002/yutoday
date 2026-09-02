import { getSiteUrl } from "@/lib/site";
import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const site = getSiteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/search"],
      },
      {
        userAgent: "Googlebot-News",
        allow: ["/", "/news/", "/news-sitemap.xml"],
      },
    ],
    sitemap: [`${site}/sitemap.xml`, `${site}/news-sitemap.xml`],
  };
}
