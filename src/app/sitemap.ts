import type { MetadataRoute } from "next";
import { locales } from "@/lib/i18n";
import { HOUSES, SERVICES } from "@/lib/content";

const base = (process.env.SITE_URL ?? "https://visit-naslavcea.md").replace(/\/$/, "");

/** Every public page, in the three languages, each pointing to its translations. */
export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ["", "/locuri", ...HOUSES.map((h) => `/cazare/${h.slug}`), ...SERVICES.map((s) => `/servicii/${s.slug}`), "/confidentialitate"];
  return paths.flatMap((p) =>
    locales.map((l) => ({
      url: `${base}/${l}${p}`,
      changeFrequency: p === "" ? ("weekly" as const) : ("monthly" as const),
      priority: p === "" ? 1 : p.startsWith("/cazare") ? 0.9 : p === "/confidentialitate" ? 0.2 : 0.7,
      alternates: { languages: Object.fromEntries(locales.map((x) => [x, `${base}/${x}${p}`])) },
    })),
  );
}
