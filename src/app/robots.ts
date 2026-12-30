import type { MetadataRoute } from "next";

const base = (process.env.SITE_URL ?? "https://visit-naslavcea.md").replace(/\/$/, "");

/** Search engines may read the whole site, except the host's panel and the guests' own pages. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/ro/rezervari", "/ru/rezervari", "/en/rezervari"] },
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
