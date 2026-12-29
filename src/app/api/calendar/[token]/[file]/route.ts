import type { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { buildFeed, tokenOk, type Site } from "@/lib/ical";

/** GET /api/calendar/<secret>/<room>-booking.ics: the room's busy nights, read by Booking or Airbnb. */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/calendar/[token]/[file]">) {
  const { token, file } = await ctx.params;
  const m = /^([a-z0-9-]+)-(booking|airbnb)\.ics$/.exec(file);
  if (!m || !(await tokenOk(token))) return new Response("Not found", { status: 404 });
  const [unit] = await db.select({ id: s.units.id }).from(s.units).where(eq(s.units.slug, m[1]));
  if (!unit) return new Response("Not found", { status: 404 });
  const body = await buildFeed(unit.id, m[2] as Site, req.nextUrl.hostname);
  return new Response(body, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": `inline; filename="${file}"`,
      "cache-control": "no-store",
    },
  });
}
