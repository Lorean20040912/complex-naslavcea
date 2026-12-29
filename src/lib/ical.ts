import "server-only";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { and, asc, eq, gt, gte, inArray, lt, or } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { addDays, eachNight, todayInMoldova } from "./dates";
import { HOLDING } from "./data";
import { touch } from "./rev";

/**
 * Keeps each room's calendar the same on the site, on Booking and on Airbnb, with the iCal files every platform reads.
 *
 * Out: Booking and Airbnb each get their own address for a room (…/bs-camera-1-booking.ics). It lists the nights
 * booked on the site, the nights the host closed, and the nights taken on the *other* platform, never the platform's
 * own nights: a stay cancelled on Booking must not come back to Booking from the site's copy.
 * In: the host pastes the room's calendar address from Booking/Airbnb; every 20 minutes those nights are closed here.
 */

export type Site = (typeof SITES)[number];
export const SITES = ["booking", "airbnb"] as const;
export const SITE_NAME: Record<Site, string> = { booking: "Booking", airbnb: "Airbnb" };

const EVERY_MS = 20 * 60_000;
const MAX_BYTES = 3 * 1024 * 1024;
const AHEAD_DAYS = 500;

/** The secret part of the calendar addresses, made once and kept in the settings. */
export async function feedToken(): Promise<string> {
  const [row] = await db.select().from(s.settings).where(eq(s.settings.key, "icalToken"));
  if (row?.value) return row.value;
  const token = randomBytes(18).toString("base64url");
  await db.insert(s.settings).values({ key: "icalToken", value: token }).onConflictDoNothing();
  const [again] = await db.select().from(s.settings).where(eq(s.settings.key, "icalToken"));
  return again.value;
}

export async function tokenOk(token: string) {
  const want = Buffer.from(await feedToken());
  const got = Buffer.from(token);
  return got.length === want.length && timingSafeEqual(got, want);
}

/** Consecutive nights → [first night, day after the last night). */
function ranges(nights: Iterable<string>): [string, string][] {
  const out: [string, string][] = [];
  for (const d of [...new Set(nights)].sort()) {
    const last = out.at(-1);
    if (last && last[1] === d) last[1] = addDays(d, 1);
    else out.push([d, addDays(d, 1)]);
  }
  return out;
}

/** The site's calendar of one room, as `site` (Booking or Airbnb) should see it. Busy nights only, no guest's name. */
export async function buildFeed(unitId: number, site: Site, host: string): Promise<string> {
  const from = addDays(todayInMoldova(), -2);
  const to = addDays(from, AHEAD_DAYS);
  const own = (await db.select({ id: s.calendarLinks.id }).from(s.calendarLinks).where(and(eq(s.calendarLinks.unitId, unitId), eq(s.calendarLinks.site, site)))).map((l) => `cal:${l.id}`);
  const [bookings, blocked] = await Promise.all([
    db
      .select({ checkIn: s.bookings.checkIn, checkOut: s.bookings.checkOut })
      .from(s.bookings)
      .where(and(eq(s.bookings.unitId, unitId), inArray(s.bookings.status, [...HOLDING]), lt(s.bookings.checkIn, to), gt(s.bookings.checkOut, from))),
    db
      .select({ day: s.blockedDays.day, source: s.blockedDays.source })
      .from(s.blockedDays)
      .where(and(eq(s.blockedDays.unitId, unitId), gte(s.blockedDays.day, from), lt(s.blockedDays.day, to))),
  ]);
  const nights: string[] = [];
  for (const b of bookings) nights.push(...eachNight(b.checkIn < from ? from : b.checkIn, b.checkOut > to ? to : b.checkOut));
  for (const b of blocked) if (!own.includes(b.source)) nights.push(b.day);

  const day = (x: string) => x.replaceAll("-", "");
  const stamp = `${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`;
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Complex Turistic Rural Naslavcea//RO", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  for (const [a, b] of ranges(nights))
    lines.push(
      "BEGIN:VEVENT",
      `UID:${unitId}-${day(a)}-${day(b)}@${host}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${day(a)}`,
      `DTEND;VALUE=DATE:${day(b)}`,
      "SUMMARY:Ocupat (Not available)",
      "TRANSP:OPAQUE",
      "END:VEVENT",
    );
  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}

/** "20270105" or "20270105T140000Z" → "2027-01-05" (the hour does not matter: a night is a day). */
function icsDay(v: string): string | null {
  const m = /^(\d{4})(\d{2})(\d{2})/.exec(v.trim());
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

/** The busy nights in an iCal file from Booking, Airbnb or any other calendar. */
export function parseNights(text: string): string[] {
  const unfolded = text.replace(/\r?\n[ \t]/g, "");
  const nights = new Set<string>();
  for (const ev of unfolded.split("BEGIN:VEVENT").slice(1)) {
    const body = ev.split("END:VEVENT")[0];
    const get = (k: string) => new RegExp(`^${k}(?:;[^:\\r\\n]*)?:(.*)$`, "m").exec(body)?.[1]?.trim();
    if (get("STATUS")?.toUpperCase() === "CANCELLED") continue;
    const a = icsDay(get("DTSTART") ?? "");
    if (!a) continue;
    let b = icsDay(get("DTEND") ?? "") ?? addDays(a, 1);
    if (b <= a) b = addDays(a, 1);
    for (const d of eachNight(a, b)) nights.add(d);
    if (nights.size > 5000) break;
  }
  return [...nights];
}

/** Plain-words reason for the host when a calendar cannot be read. */
function why(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  if (/abort|timeout/i.test(m)) return "Booking/Airbnb nu a răspuns la timp. Încercăm din nou peste 20 de minute.";
  if (/^HTTP 4/.test(m)) return "Adresa nu mai merge. Copiați din nou adresa calendarului și lipiți-o aici.";
  if (/^HTTP 5/.test(m)) return "Booking/Airbnb are o problemă acum. Încercăm din nou peste 20 de minute.";
  if (m === "notcal") return "Adresa lipită nu este a unui calendar. Copiați adresa care se termină cu .ics.";
  return "Nu s-a putut citi calendarul. Încercăm din nou peste 20 de minute.";
}

/** Reads one Booking/Airbnb calendar and closes its nights on the site (and opens the ones it no longer has). */
export async function syncLink(id: number): Promise<{ ok: boolean; nights: number; error: string }> {
  const [link] = await db.select().from(s.calendarLinks).where(eq(s.calendarLinks.id, id));
  if (!link) return { ok: false, nights: 0, error: "" };
  const source = `cal:${link.id}`;
  try {
    const res = await fetch(link.url, { signal: AbortSignal.timeout(20_000), redirect: "follow", headers: { accept: "text/calendar, */*" }, cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const len = Number(res.headers.get("content-length") ?? 0);
    if (len > MAX_BYTES) throw new Error("big");
    const text = (await res.text()).slice(0, MAX_BYTES);
    if (!text.includes("BEGIN:VCALENDAR")) throw new Error("notcal");

    const today = todayInMoldova();
    const nights = parseNights(text).filter((d) => d >= addDays(today, -1) && d < addDays(today, AHEAD_DAYS));
    await db.transaction(async (tx) => {
      await tx.delete(s.blockedDays).where(and(eq(s.blockedDays.unitId, link.unitId), eq(s.blockedDays.source, source)));
      // a night the host already closed by hand stays hers
      for (let i = 0; i < nights.length; i += 200)
        await tx
          .insert(s.blockedDays)
          .values(nights.slice(i, i + 200).map((day) => ({ unitId: link.unitId, day, source })))
          .onConflictDoNothing();
      await tx.update(s.calendarLinks).set({ lastOk: new Date().toISOString(), error: "" }).where(eq(s.calendarLinks.id, link.id));
    });
    touch("days");
    return { ok: true, nights: nights.length, error: "" };
  } catch (e) {
    const error = why(e);
    await db.update(s.calendarLinks).set({ error }).where(eq(s.calendarLinks.id, link.id));
    return { ok: false, nights: 0, error };
  }
}

export async function syncAll() {
  const links = await db.select({ id: s.calendarLinks.id }).from(s.calendarLinks).orderBy(asc(s.calendarLinks.id));
  for (const l of links) await syncLink(l.id);
}

/** Saves (or, with an empty address, removes) the Booking/Airbnb calendar of a room, then reads it at once. */
export async function saveLink(unitId: number, site: Site, url: string) {
  const [old] = await db.select().from(s.calendarLinks).where(and(eq(s.calendarLinks.unitId, unitId), eq(s.calendarLinks.site, site)));
  if (!url) {
    if (old) {
      await db.delete(s.blockedDays).where(and(eq(s.blockedDays.unitId, unitId), eq(s.blockedDays.source, `cal:${old.id}`)));
      await db.delete(s.calendarLinks).where(eq(s.calendarLinks.id, old.id));
      touch("days");
    }
    return { ok: true, nights: 0, error: "" };
  }
  let id = old?.id;
  if (old) await db.update(s.calendarLinks).set({ url, error: "", lastOk: old.url === url ? old.lastOk : "" }).where(eq(s.calendarLinks.id, old.id));
  else [{ id }] = await db.insert(s.calendarLinks).values({ unitId, site, url }).returning({ id: s.calendarLinks.id });
  return syncLink(id!);
}

/** Checks a pasted address: only a public https page, never this computer or the home network. */
export function cleanUrl(raw: string): string | null {
  const t = raw.trim().replace(/^webcal:\/\//i, "https://");
  if (!t) return "";
  let u: URL;
  try {
    u = new URL(t);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.username || u.password) return null;
  const h = u.hostname.toLowerCase();
  if (h === "localhost" || h.endsWith(".local") || h.endsWith(".localhost") || /^[\d.]+$/.test(h) || h.includes(":")) return null;
  return u.toString().slice(0, 1000);
}

/** For the panel: the nights each link closed, so the host sees it works. */
export async function linkState() {
  const links = await db.select().from(s.calendarLinks);
  const today = todayInMoldova();
  const counts = new Map<string, number>();
  if (links.length) {
    const rows = await db
      .select({ source: s.blockedDays.source })
      .from(s.blockedDays)
      .where(and(gte(s.blockedDays.day, today), or(...links.map((l) => eq(s.blockedDays.source, `cal:${l.id}`)))));
    for (const r of rows) counts.set(r.source, (counts.get(r.source) ?? 0) + 1);
  }
  return links.map((l) => ({ unitId: l.unitId, site: l.site as Site, url: l.url, lastOk: l.lastOk, error: l.error, nights: counts.get(`cal:${l.id}`) ?? 0 }));
}

/** Every 20 minutes, once per server. */
export function startCalendars() {
  const g = globalThis as unknown as { __calendars?: boolean };
  if (g.__calendars) return;
  g.__calendars = true;
  const run = () => syncAll().catch((e) => console.error("Calendarele Booking/Airbnb:", e));
  setTimeout(run, 40_000).unref?.();
  setInterval(run, EVERY_MS).unref?.();
}
