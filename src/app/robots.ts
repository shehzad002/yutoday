import { getSiteUrl } from "@/lib/site";
import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const site = getSiteUrl();
  return {
    rules: [
      {
        userAgent: [
          "GPTBot",
          "OAI-SearchBot",
          "ChatGPT-User",
          "ClaudeBot",
          "Claude-SearchBot",
          "Claude-User",
          "Google-Extended",
          "Google-CloudVertexBot",
          "PerplexityBot",
          "Applebot",
        ],
        allow: "/",
        disallow: ["/api/", "/search", "/admin"],
      },
      {
        userAgent: ["Bytespider", "CCBot"],
        disallow: "/",
      },
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/search", "/admin"],
      },
      {
        userAgent: "Googlebot-News",
        allow: ["/", "/news/", "/latest", "/news-sitemap.xml", "/img/"],
      },
    ],
    sitemap: [`${site}/sitemap.xml`, `${site}/news-sitemap.xml`, `${site}/image-sitemap.xml`],
  };
}
