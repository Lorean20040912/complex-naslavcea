import "server-only";
import { and, asc, eq, gt, gte, inArray, lt } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { eachNight } from "./dates";
import { isWinter, type Seasons } from "./pricing";

/** Statuses that hold the dates. A refused or cancelled booking frees them. */
export const HOLDING = ["pending", "confirmed", "paid"] as const;

export type PublicUnit = {
  id: number;
  slug: string;
  kind: "house" | "dorm" | "camping";
  /** Slug of the guesthouse it belongs to. */
  property: string;
  name: s.I18n;
  tagline: s.I18n;
  rooms: s.I18n;
  features: s.I18nList;
  capacity: number;
  minGuests: number;
  stock: number;
  priceMode: "per_person" | "per_unit";
  priceSummer: number;
  priceWinter: number;
  winterFee: number;
  breakfastIncluded: boolean;
  summerOnly: boolean;
  photos: { src: string; alt: s.I18n }[];
};
export type PublicExtra = { slug: string; name: s.I18n; price: number; mult: "per_person_night" | "per_person" | "per_stay" };
export type PublicProperty = { slug: string; name: string };
export type SiteData = {
  properties: PublicProperty[];
  units: PublicUnit[];
  extras: PublicExtra[];
  seasons: Seasons;
  depositPct: number;
  phone: string;
  cardEnabled: boolean;
  sepaEnabled: boolean;
};

export async function getSettings(): Promise<Record<string, string>> {
  const rows = await db.select().from(s.settings);
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

export async function getSiteData(): Promise<SiteData> {
  const [props, units, photos, extras, st] = await Promise.all([
    db.select().from(s.properties).where(eq(s.properties.active, true)).orderBy(asc(s.properties.sort)),
    db.select().from(s.units).where(eq(s.units.active, true)).orderBy(asc(s.units.sort)),
    db.select().from(s.photos).orderBy(asc(s.photos.sort)),
    db.select().from(s.extras).where(eq(s.extras.active, true)).orderBy(asc(s.extras.sort)),
    getSettings(),
  ]);
  const propSlug = new Map(props.map((p) => [p.id, p.slug]));
  return {
    properties: props.map((p) => ({ slug: p.slug, name: p.name.ro })),
    units: units
      .filter((u) => propSlug.has(u.propertyId))
      .map((u) => ({
      id: u.id,
      slug: u.slug,
      kind: u.kind,
      property: propSlug.get(u.propertyId)!,
      name: u.name,
      tagline: u.tagline,
      rooms: u.rooms,
      features: u.features,
      capacity: u.capacity,
      minGuests: u.minGuests,
      stock: u.stock,
      priceMode: u.priceMode,
      priceSummer: u.priceSummer,
      priceWinter: u.priceWinter,
      winterFee: u.winterFee,
      breakfastIncluded: u.breakfastIncluded,
      summerOnly: u.summerOnly,
      photos: photos.filter((p) => p.unitId === u.id).map((p) => ({ src: p.src, alt: p.alt })),
    })),
    extras: extras.map((x) => ({ slug: x.slug, name: x.name, price: x.price, mult: x.mult })),
    seasons: { winterStart: st.winterStart ?? "11-01", winterEnd: st.winterEnd ?? "03-31" },
    depositPct: Number(st.depositPct ?? 50),
    phone: st.phone ?? "",
    cardEnabled: Boolean(process.env.MAIB_PROJECT_ID),
    sepaEnabled: Boolean(st.sepaIban?.trim()),
  };
}

type Reader = Pick<typeof db, "select">;

/**
 * How many places are taken on each night between `from` and `to` (to exclusive),
 * and which nights the host closed by hand.
 */
export async function occupancy(unitId: number, from: string, to: string, r: Reader = db) {
  const [rows, blocked, unit, seasonRows] = await Promise.all([
    r
      .select({ checkIn: s.bookings.checkIn, checkOut: s.bookings.checkOut, quantity: s.bookings.quantity })
      .from(s.bookings)
      .where(
        and(
          eq(s.bookings.unitId, unitId),
          inArray(s.bookings.status, [...HOLDING]),
          lt(s.bookings.checkIn, to),
          gt(s.bookings.checkOut, from),
        ),
      ),
    r
      .select({ day: s.blockedDays.day })
      .from(s.blockedDays)
      .where(and(eq(s.blockedDays.unitId, unitId), gte(s.blockedDays.day, from), lt(s.blockedDays.day, to))),
    r.select({ summerOnly: s.units.summerOnly }).from(s.units).where(eq(s.units.id, unitId)),
    r.select().from(s.settings).where(inArray(s.settings.key, ["winterStart", "winterEnd"])),
  ]);
  const closed = new Set(blocked.map((b) => b.day));
  // A place closed in winter: every winter night counts as closed.
  if (unit[0]?.summerOnly) {
    const st = Object.fromEntries(seasonRows.map((x) => [x.key, x.value]));
    const seasons = { winterStart: st.winterStart ?? "11-01", winterEnd: st.winterEnd ?? "03-31" };
    for (const d of eachNight(from, to)) if (isWinter(d, seasons)) closed.add(d);
  }
  const taken = new Map<string, number>();
  for (const b of rows)
    for (const d of eachNight(b.checkIn < from ? from : b.checkIn, b.checkOut > to ? to : b.checkOut))
      taken.set(d, (taken.get(d) ?? 0) + b.quantity);
  return { taken, blocked: closed };
}

/** Nights a visitor cannot pick: closed by the host, or with no place left. */
export async function busyNights(unitId: number, stock: number, from: string, to: string): Promise<string[]> {
  const { taken, blocked } = await occupancy(unitId, from, to);
  const out = new Set(blocked);
  for (const [d, n] of taken) if (n >= stock) out.add(d);
  return [...out].sort();
}

export async function isFree(unitId: number, stock: number, checkIn: string, checkOut: string, quantity: number, r: Reader = db) {
  const { taken, blocked } = await occupancy(unitId, checkIn, checkOut, r);
  return eachNight(checkIn, checkOut).every((d) => !blocked.has(d) && (taken.get(d) ?? 0) + quantity <= stock);
}
