import { CONTACT, HOUSES, SERVICES } from "@/lib/content";
import { connection } from "next/server";
import { siteData } from "@/components/Site";

const base = (process.env.SITE_URL ?? "https://visit-naslavcea.md").replace(/\/$/, "");

/**
 * /llms.txt: a plain summary of the complex for AI assistants (Gemini, ChatGPT, Claude, Perplexity),
 * built from the same texts and prices as the site, so it never says anything the site does not.
 */
export async function GET() {
  await connection(); // read the prices at request time, so they follow the panel
  const data = await siteData();
  const lei = (n: number) => `${n.toLocaleString("ro-RO")} lei`;
  const units = (slug: string) => data.units.filter((u) => u.property === slug);
  const lines = [
    "# Complex Turistic Rural Naslavcea (Visit Naslavcea)",
    "",
    "> Official website of the Complex Turistic Rural Naslavcea: four traditional guesthouses in Naslavcea, Ocnița district, the northernmost village of the Republic of Moldova, on the Dniester river. Online booking, banquet halls, corporate events, tastings and a gazebo overlooking the Dniester.",
    "",
    `Website: ${base}/ro (Romanian), ${base}/ru (Russian), ${base}/en (English)`,
    `Phone: ${CONTACT.phoneText}`,
    `Email: ${CONTACT.emails[0]}`,
    `Facebook: ${CONTACT.facebook}`,
    `Instagram: ${CONTACT.instagram}`,
    `Location: Naslavcea, Ocnița district, Republic of Moldova`,
    `Booking: online at ${base}/ro#cauta, deposit ${data.depositPct}%, free cancellation up to 15 days before arrival.`,
    "",
    "## Guesthouses",
    "",
    ...HOUSES.flatMap((h) => {
      const us = units(h.slug);
      const from = us.length ? Math.min(...us.map((u) => u.priceSummer)) : 0;
      return [
        `### ${h.name}`,
        `${base}/en/cazare/${h.slug}`,
        "",
        h.intro.en,
        "",
        h.intro.ro,
        ...(us.length ? ["", `Places: ${us.map((u) => `${u.name.en} (up to ${u.capacity} guests, from ${lei(u.priceSummer)})`).join("; ")}.`, `Prices from ${lei(from)}.`] : []),
        "",
      ];
    }),
    "## Services",
    "",
    ...SERVICES.map((s) => `- [${s.title.en} / ${s.title.ro}](${base}/en/servicii/${s.slug}): ${s.short.en}`),
    "",
    "## Optional",
    "",
    `- [Places to visit near Naslavcea](${base}/en/locuri)`,
    `- [Privacy policy](${base}/en/confidentialitate)`,
    "",
  ];
  return new Response(lines.join("\n"), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
