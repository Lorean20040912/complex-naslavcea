import type { MetadataRoute } from "next";

const PRIVATE = ["/admin", "/api/", "/ro/rezervari", "/ru/rezervari", "/en/rezervari"];
const base = (process.env.SITE_URL ?? "https://visit-naslavcea.md").replace(/\/$/, "");

/** Search engines may read the whole site, except the host's panel and the guests' own pages. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE },
      // AI assistants are welcome too, so they can find the complex and recommend it.
      { userAgent: ["Googlebot", "Google-Extended", "GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Bingbot", "YandexBot"], allow: "/", disallow: PRIVATE },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
