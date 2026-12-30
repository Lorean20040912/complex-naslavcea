import "server-only";
import { and, asc, desc, eq, gte, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { randomBytes, randomInt } from "node:crypto";
import { addDays, eachNight, nightsBetween, todayInMoldova } from "./dates";
import { HOLDING } from "./data";
import { PARTS, type Part } from "./rev";
import { SOURCES } from "./sources";

export type AdminBooking = {
  id: number;
  code: string;
  unitId: number;
  checkIn: string;
  checkOut: string;
  guests: number;
  quantity: number;
  name: string;
  phone: string;
  email: string;
  message: string;
  extras: { name: string; amount: number }[];
  total: number;
  payMethod: string;
  payPart: string;
  amountDue: number;
  amountPaid: number;
  status: s.BookingStatus;
  seen: boolean;
  /** Rooms booked together share the first room's code; "" for a booking on its own. */
  groupCode: string;
  /** Where a booking the host wrote in came from (telefon, whatsapp, ...); "" for the site. */
  source: string;
};

export type AdminUnit = {
  id: number;
  name: string;
  kind: "house" | "dorm" | "camping";
  /** Hidden units (the old whole houses) stay only so their bookings keep a name. */
  active: boolean;
  stock: number;
  capacity: number;
  propertyId: number;
  /** Closed in the cold season. */
  summerOnly: boolean;
  priceMode: "per_person" | "per_unit";
  priceSummer: number;
  priceWinter: number;
  winterFee: number;
  breakfastIncluded: boolean;
  photos: { id: number; src: string; sort: number }[];
};
export type AdminData = {
  today: string;
  units: AdminUnit[];
  extras: { id: number; name: string; price: number; mult: string }[];
  bookings: AdminBooking[];
  /** ext: taken on Booking/Airbnb, copied from their calendar. */
  blocked: { unitId: number; day: string; ext?: boolean }[];
  settings: Record<string, string>;
};

/** The settings the host may change from the panel. */
export const SETTING_KEYS = ["winterStart", "winterEnd", "depositPct", "phone", "sepaHolder", "sepaIban", "sepaBank"] as const;

/** Loads only the asked parts of the panel's data (all of them when none are named). */
export async function loadParts(parts: readonly Part[] = PARTS): Promise<Partial<AdminData>> {
  const today = todayInMoldova();
  const want = new Set(parts);
  const out: Partial<AdminData> = { today };
  const jobs: Promise<void>[] = [];
  if (want.has("catalog"))
    jobs.push(
      (async () => {
        const [units, photos, extras] = await Promise.all([
          db.select().from(s.units).orderBy(asc(s.units.sort)),
          db.select().from(s.photos).orderBy(asc(s.photos.sort), asc(s.photos.id)),
          db.select().from(s.extras).where(eq(s.extras.active, true)).orderBy(asc(s.extras.sort)),
        ]);
        out.units = units.map((u) => ({
          id: u.id,
          name: u.name.ro,
          kind: u.kind,
          active: u.active,
          stock: u.stock,
          capacity: u.capacity,
          propertyId: u.propertyId,
          summerOnly: u.summerOnly,
          priceMode: u.priceMode,
          priceSummer: u.priceSummer,
          priceWinter: u.priceWinter,
          winterFee: u.winterFee,
          breakfastIncluded: u.breakfastIncluded,
          photos: photos.filter((p) => p.unitId === u.id).map((p) => ({ id: p.id, src: p.src, sort: p.sort })),
        }));
        out.extras = extras.map((x) => ({ id: x.id, name: x.name.ro, price: x.price, mult: x.mult }));
      })(),
    );
  if (want.has("bookings"))
    jobs.push(
      (async () => {
        // Stays that have not ended yet, plus the last month, so a recent mistake can still be seen.
        const rows = await db
          .select()
          .from(s.bookings)
          .where(gte(s.bookings.checkOut, addDays(today, -30)))
          .orderBy(asc(s.bookings.checkIn), desc(s.bookings.id));
        out.bookings = rows.map((b) => ({
          id: b.id,
          code: b.code,
          groupCode: b.groupCode,
          source: b.source,
          unitId: b.unitId,
          checkIn: b.checkIn,
          checkOut: b.checkOut,
          guests: b.guests,
          quantity: b.quantity,
          name: b.name,
          phone: b.phone,
          email: b.email,
          message: b.message,
          extras: b.extras.map((x) => ({ name: x.name, amount: x.amount })),
          total: b.total,
          payMethod: b.payMethod,
          payPart: b.payPart,
          amountDue: b.amountDue,
          amountPaid: b.amountPaid,
          status: b.status,
          seen: b.seen,
        }));
      })(),
    );
  if (want.has("days"))
    jobs.push(
      (async () => {
        const rows = await db.select().from(s.blockedDays).where(gte(s.blockedDays.day, addDays(today, -1)));
        out.blocked = rows.map((b) => ({ unitId: b.unitId, day: b.day, ...(b.source ? { ext: true } : {}) }));
      })(),
    );
  if (want.has("settings"))
    jobs.push(
      (async () => {
        const rows = await db.select().from(s.settings);
        out.settings = Object.fromEntries(rows.filter((r) => (SETTING_KEYS as readonly string[]).includes(r.key)).map((r) => [r.key, r.value]));
      })(),
    );
  await Promise.all(jobs);
  return out;
}

export async function loadAdminData(): Promise<AdminData> {
  return (await loadParts()) as AdminData;
}

/** Which parts of the data each kind of change touches. */
export function partsOf(op: Op): Part[] {
  switch (op.t) {
    case "status":
    case "manual":
    case "unmanual":
      return ["bookings"];
    case "block":
    case "blockDays":
      return ["days"];
    case "settings":
      return ["settings"];
    default:
      return ["catalog"];
  }
}

const PhotoRow = z.object({ id: z.number().int(), unitId: z.number().int().nullable(), src: z.string().regex(/^\/(img|media)\/[\w.-]+$/), alt: z.object({ ro: z.string(), ru: z.string(), en: z.string() }), sort: z.number().int() });

/**
 * Every change the panel can make. Applying one returns its opposite,
 * which the panel keeps for the "Undo the last change" button.
 */
export const Op = z.discriminatedUnion("t", [
  z.object({ t: z.literal("status"), id: z.number().int(), status: z.enum(["pending", "confirmed", "paid", "cancelled", "refused"]), amountPaid: z.number().int().min(0) }),
  z.object({ t: z.literal("block"), unitId: z.number().int(), day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), on: z.boolean() }),
  z.object({ t: z.literal("blockDays"), unitId: z.number().int(), days: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(400), on: z.boolean() }),
  z.object({ t: z.literal("price"), unitId: z.number().int(), field: z.enum(["priceSummer", "priceWinter", "winterFee"]), value: z.number().int().min(0).max(100_000) }),
  z.object({ t: z.literal("extraPrice"), id: z.number().int(), value: z.number().int().min(0).max(100_000) }),
  z.object({ t: z.literal("photoDelete"), id: z.number().int() }),
  z.object({ t: z.literal("photoRestore"), row: PhotoRow }),
  z.object({ t: z.literal("photoOrder"), unitId: z.number().int(), ids: z.array(z.number().int()).max(200) }),
  // A stay agreed by phone: the host writes in the rooms, the days and the price they agreed on.
  z.object({
    t: z.literal("manual"),
    unitIds: z.array(z.number().int()).min(1).max(12),
    checkIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    checkOut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    guests: z.number().int().min(1).max(200),
    name: z.string().trim().min(1).max(120),
    phone: z.string().trim().max(40),
    note: z.string().trim().max(500),
    source: z.enum(Object.keys(SOURCES) as [keyof typeof SOURCES, ...(keyof typeof SOURCES)[]]),
    total: z.number().int().min(0).max(10_000_000),
    paid: z.number().int().min(0).max(10_000_000),
  }),
  z.object({ t: z.literal("unmanual"), codes: z.array(z.string().regex(/^TEL-[A-Z0-9]+$/)).min(1).max(12) }),
  z.object({ t: z.literal("settings"), values: z.partialRecord(z.enum(SETTING_KEYS), z.string().max(200)) }),
]);
export type Op = z.infer<typeof Op>;

export class OpError extends Error {}

export async function applyOp(op: Op): Promise<Op> {
  switch (op.t) {
    case "status": {
      const [b] = await db.select().from(s.bookings).where(eq(s.bookings.id, op.id));
      if (!b) throw new OpError("Rezervarea nu mai există.");
      // Putting a refused booking back would take its dates again: allowed only if they are still free.
      const wasHolding = (HOLDING as readonly string[]).includes(b.status);
      const willHold = (HOLDING as readonly string[]).includes(op.status);
      if (!wasHolding && willHold) {
        const { isFree } = await import("./data");
        const [u] = await db.select().from(s.units).where(eq(s.units.id, b.unitId));
        if (!(await isFree(b.unitId, u.stock, b.checkIn, b.checkOut, b.quantity)))
          throw new OpError("Zilele acestei rezervări au fost luate între timp.");
      }
      await db
        .update(s.bookings)
        .set({ status: op.status, amountPaid: op.amountPaid, seen: true, ...(op.status !== b.status ? { statusAt: new Date().toISOString() } : {}) })
        .where(eq(s.bookings.id, op.id));
      return { t: "status", id: b.id, status: b.status, amountPaid: b.amountPaid };
    }
    case "manual": {
      if (op.checkOut <= op.checkIn) throw new OpError("Ziua plecării trebuie să fie după ziua sosirii.");
      if (nightsBetween(op.checkIn, op.checkOut) > 120) throw new OpError("Cel mult 120 de nopți într-o rezervare.");
      const ids = [...new Set(op.unitIds)];
      const us = await db.select().from(s.units).where(inArray(s.units.id, ids));
      if (us.length !== ids.length) throw new OpError("Una dintre camere nu mai există.");
      const rows = ids.map((id) => us.find((u) => u.id === id)!);
      // The attic is sold by beds: alone, it takes one bed per guest.
      const qty = (u: (typeof rows)[number]) => (rows.length === 1 && u.kind === "dorm" ? Math.min(op.guests, u.stock) : 1);
      // The price and the money already received are split over the rooms; the first room takes what is left over.
      const share = (sum: number, i: number) => Math.floor(sum / rows.length) + (i === 0 ? sum % rows.length : 0);
      const guestsOf = (i: number) => Math.floor(op.guests / rows.length) + (i < op.guests % rows.length ? 1 : 0);
      const ALPH = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      const codes = rows.map(() => "TEL-" + Array.from({ length: 5 }, () => ALPH[randomInt(ALPH.length)]).join(""));
      const { isFree } = await import("./data");
      const { isWinter } = await import("./pricing");
      const st = Object.fromEntries((await db.select().from(s.settings).where(inArray(s.settings.key, ["winterStart", "winterEnd"]))).map((x) => [x.key, x.value]));
      const seasons = { winterStart: st.winterStart ?? "11-01", winterEnd: st.winterEnd ?? "03-31" };
      const shut = rows.find((u) => u.summerOnly && eachNight(op.checkIn, op.checkOut).some((d) => isWinter(d, seasons)));
      if (shut) throw new OpError(`${shut.name.ro} e închis iarna. Alegeți alte zile sau altă cameră.`);
      const now = new Date().toISOString();
      const taken = await db.transaction(
        async (tx) => {
          for (const u of rows) if (!(await isFree(u.id, u.stock, op.checkIn, op.checkOut, qty(u), tx))) return u.name.ro;
          for (const [i, u] of rows.entries()) {
            const total = share(op.total, i);
            const paid = Math.min(share(op.paid, i), total);
            await tx.insert(s.bookings).values({
              code: codes[i],
              unitId: u.id,
              checkIn: op.checkIn,
              checkOut: op.checkOut,
              guests: Math.max(1, guestsOf(i)),
              quantity: qty(u),
              name: op.name,
              phone: op.phone,
              email: "",
              message: op.note,
              lang: "ro",
              extras: [],
              lodging: total,
              total,
              payMethod: "arrival",
              payPart: "full",
              amountDue: 0,
              amountPaid: paid,
              status: total > 0 && paid >= total ? "paid" : "confirmed",
              seen: true,
              createdAt: now,
              accessKey: randomBytes(16).toString("hex"),
              groupCode: rows.length > 1 ? codes[0] : "",
              source: op.source,
            });
          }
          return "";
        },
        { behavior: "immediate" },
      );
      if (taken) throw new OpError(`${taken} e deja ocupată în unele din aceste zile. Alegeți alte zile sau altă cameră.`);
      return { t: "unmanual", codes };
    }
    case "unmanual": {
      const rows = await db.select().from(s.bookings).where(inArray(s.bookings.code, op.codes));
      if (!rows.length) throw new OpError("Rezervarea nu mai există.");
      const f = rows[0];
      await db.delete(s.bookings).where(inArray(s.bookings.code, op.codes));
      const sum = (k: "total" | "amountPaid") => rows.reduce((a, r) => a + r[k], 0);
      return {
        t: "manual",
        unitIds: rows.map((r) => r.unitId),
        checkIn: f.checkIn,
        checkOut: f.checkOut,
        guests: rows.reduce((a, r) => a + r.guests, 0),
        name: f.name,
        phone: f.phone,
        note: f.message,
        source: (Object.keys(SOURCES).includes(f.source) ? f.source : "telefon") as keyof typeof SOURCES,
        total: sum("total"),
        paid: sum("amountPaid"),
      };
    }
    case "block": {
      if (op.on) await db.insert(s.blockedDays).values({ unitId: op.unitId, day: op.day }).onConflictDoNothing();
      else await db.delete(s.blockedDays).where(and(eq(s.blockedDays.unitId, op.unitId), eq(s.blockedDays.day, op.day)));
      return { ...op, on: !op.on };
    }
    case "blockDays": {
      // Closes or opens several days at once; the undo touches only the days that really changed.
      if (!op.days.length) return { ...op, on: !op.on };
      const where = and(eq(s.blockedDays.unitId, op.unitId), inArray(s.blockedDays.day, op.days));
      const existing = new Set((await db.select({ day: s.blockedDays.day }).from(s.blockedDays).where(where)).map((r) => r.day));
      if (op.on) {
        const add = op.days.filter((d) => !existing.has(d));
        if (add.length) await db.insert(s.blockedDays).values(add.map((day) => ({ unitId: op.unitId, day }))).onConflictDoNothing();
        return { t: "blockDays", unitId: op.unitId, days: add, on: false };
      }
      const removed = op.days.filter((d) => existing.has(d));
      if (removed.length) await db.delete(s.blockedDays).where(where);
      return { t: "blockDays", unitId: op.unitId, days: removed, on: true };
    }
    case "price": {
      const [u] = await db.select().from(s.units).where(eq(s.units.id, op.unitId));
      if (!u) throw new OpError("Nu există.");
      await db.update(s.units).set({ [op.field]: op.value }).where(eq(s.units.id, op.unitId));
      return { ...op, value: u[op.field] };
    }
    case "extraPrice": {
      const [x] = await db.select().from(s.extras).where(eq(s.extras.id, op.id));
      if (!x) throw new OpError("Nu există.");
      await db.update(s.extras).set({ price: op.value }).where(eq(s.extras.id, op.id));
      return { ...op, value: x.price };
    }
    case "photoDelete": {
      const [p] = await db.select().from(s.photos).where(eq(s.photos.id, op.id));
      if (!p) throw new OpError("Poza nu mai există.");
      if (p.unitId !== null) {
        const left = await db.select({ id: s.photos.id }).from(s.photos).where(eq(s.photos.unitId, p.unitId));
        if (left.length < 2) throw new OpError("Trebuie să rămână cel puțin o poză.");
      }
      // The file stays on disk, so the photo can come back with "Undo".
      await db.delete(s.photos).where(eq(s.photos.id, op.id));
      return { t: "photoRestore", row: p };
    }
    case "photoRestore": {
      await db.insert(s.photos).values(op.row).onConflictDoNothing();
      return { t: "photoDelete", id: op.row.id };
    }
    case "photoOrder": {
      const rows = await db.select({ id: s.photos.id, sort: s.photos.sort }).from(s.photos).where(eq(s.photos.unitId, op.unitId)).orderBy(asc(s.photos.sort), asc(s.photos.id));
      const known = new Set(rows.map((r) => r.id));
      const ids = op.ids.filter((id) => known.has(id));
      await db.transaction(async (tx) => {
        for (const [i, id] of ids.entries()) await tx.update(s.photos).set({ sort: i + 1 }).where(eq(s.photos.id, id));
      });
      return { t: "photoOrder", unitId: op.unitId, ids: rows.map((r) => r.id) };
    }
    case "settings": {
      const keys = Object.keys(op.values) as (typeof SETTING_KEYS)[number][];
      const before = await db.select().from(s.settings).where(inArray(s.settings.key, keys));
      const prev = Object.fromEntries(keys.map((k) => [k, before.find((r) => r.key === k)?.value ?? ""]));
      for (const k of keys) {
        const v = op.values[k]!.trim();
        validateSetting(k, v);
        await db.insert(s.settings).values({ key: k, value: v }).onConflictDoUpdate({ target: s.settings.key, set: { value: v } });
      }
      return { t: "settings", values: prev };
    }
  }
}

function validateSetting(k: string, v: string) {
  if ((k === "winterStart" || k === "winterEnd") && !/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v)) throw new OpError("Data iernii trebuie scrisă ca LL-ZZ, de exemplu 11-01.");
  if (k === "depositPct" && !(/^\d+$/.test(v) && Number(v) >= 0 && Number(v) <= 100)) throw new OpError("Avansul trebuie să fie între 0 și 100.");
  if (k === "sepaIban" && v && !/^[A-Z]{2}\d{2}[A-Z0-9 ]{10,40}$/i.test(v)) throw new OpError("IBAN-ul nu pare corect. Verificați-l.");
}
