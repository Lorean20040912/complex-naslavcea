import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { and, asc, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { currentAdmin } from "@/lib/auth";
import { siteUrl } from "@/lib/guest";
import { SITES, cleanUrl, feedToken, linkState, saveLink } from "@/lib/ical";

export type CalRoom = { unitId: number; slug: string; name: string; house: string };
export type CalLink = Awaited<ReturnType<typeof linkState>>[number];
export type CalData = { base: string; rooms: CalRoom[]; links: CalLink[] };

async function state(origin: string): Promise<CalData> {
  const [token, rows, links] = await Promise.all([
    feedToken(),
    db
      .select({ unitId: s.units.id, slug: s.units.slug, name: s.units.name, house: s.properties.name })
      .from(s.units)
      .innerJoin(s.properties, eq(s.units.propertyId, s.properties.id))
      // one room each: the shared attic and the tents have several places and are sold only on the site
      .where(and(eq(s.units.active, true), eq(s.units.kind, "house")))
      .orderBy(asc(s.properties.sort), asc(s.units.sort)),
    linkState(),
  ]);
  return {
    base: `${siteUrl(origin)}/api/calendar/${token}/`,
    rooms: rows.map((r) => ({ unitId: r.unitId, slug: r.slug, name: r.name.ro.split(" · ").at(-1)!, house: r.house.ro })),
    links,
  };
}

const out = () => NextResponse.json({ error: "Ați fost deconectat. Intrați din nou." }, { status: 401 });

export async function GET(req: NextRequest) {
  if (!(await currentAdmin())) return out();
  return NextResponse.json(await state(req.nextUrl.origin), { headers: { "cache-control": "no-store" } });
}

const Body = z.object({ unitId: z.number().int(), site: z.enum(SITES), url: z.string().max(2000) });

/** Saves the address of a room's Booking/Airbnb calendar (empty = disconnect) and reads it at once. */
export async function POST(req: NextRequest) {
  if (!(await currentAdmin())) return out();
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Ceva nu a mers. Încercați din nou." }, { status: 400 });
  const url = cleanUrl(body.data.url);
  if (url === null) return NextResponse.json({ error: "Adresa nu pare corectă. Ea începe cu https:// și se termină de obicei cu .ics." }, { status: 400 });
  const [room] = await db.select({ id: s.units.id }).from(s.units).where(and(eq(s.units.id, body.data.unitId), eq(s.units.kind, "house")));
  if (!room) return NextResponse.json({ error: "Camera nu există." }, { status: 404 });
  const r = await saveLink(room.id, body.data.site, url);
  return NextResponse.json({ ...r, data: await state(req.nextUrl.origin) });
}
