import type { NextRequest } from "next/server";
import { currentGuest, siteUrl } from "@/lib/guest";
import { canSee, tripByCode } from "@/lib/trips";
import { getSettings } from "@/lib/data";
import { getDict } from "@/lib/i18n";
import { langOf } from "@/lib/go";
import { ROUTE_URL } from "@/lib/mail";

/** "Add to calendar": an all-day event from arrival to departure, readable by any phone. */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/guest/ics/[code]">) {
  const { code } = await ctx.params;
  const b = await tripByCode(code);
  if (!b || !canSee(b, await currentGuest(), req.nextUrl.searchParams.get("k"))) return new Response("Not found", { status: 404 });
  const lang = langOf(b.lang);
  const d = getDict(lang);
  const phone = (await getSettings()).phone ?? "";
  const day = (x: string) => x.replaceAll("-", "");
  const esc = (t: string) => t.replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n");
  const link = `${siteUrl(req.nextUrl.origin)}/${lang}/rezervari/${b.code}?k=${b.accessKey}`;
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Complex Turistic Rural Naslavcea//RO",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${b.code}@visit-naslavcea.md`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
    `DTSTART;VALUE=DATE:${day(b.checkIn)}`,
    `DTEND;VALUE=DATE:${day(b.checkOut)}`,
    `SUMMARY:${esc(`${d.trips.calTitle} · ${b.unit.name[lang]}`)}`,
    `LOCATION:${esc(d.contact.addressText.replace("\n", ", "))}`,
    `DESCRIPTION:${esc(`${d.trips.code}: ${b.code}\n${phone}\n${link}\n${ROUTE_URL}`)}`,
    `URL:${link}`,
    "BEGIN:VALARM",
    "TRIGGER:-P1D",
    "ACTION:DISPLAY",
    `DESCRIPTION:${esc(d.trips.calTitle)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  return new Response(ics, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": `attachment; filename="${b.code}.ics"`,
      "cache-control": "private, no-store",
    },
  });
}
