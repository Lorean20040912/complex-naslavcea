import "server-only";
import { desc, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { nightsBetween } from "./dates";
import { keyMatches, type Guest } from "./guest";

export type TripRow = typeof s.bookings.$inferSelect & { unit: typeof s.units.$inferSelect; cover: string };
/** What the guest sees: the five statuses, plus "done" once a kept booking is over. */
export type TripState = "pending" | "confirmed" | "paid" | "cancelled" | "refused" | "done";

async function withUnits(rows: (typeof s.bookings.$inferSelect)[]): Promise<TripRow[]> {
  if (!rows.length) return [];
  const [units, photos] = await Promise.all([db.select().from(s.units), db.select().from(s.photos)]);
  return rows.flatMap((b) => {
    const unit = units.find((u) => u.id === b.unitId);
    if (!unit) return [];
    const cover = photos.filter((p) => p.unitId === unit.id).sort((a, z) => a.sort - z.sort)[0]?.src ?? "/img/hero.webp";
    return [{ ...b, unit, cover }];
  });
}

export async function tripsFor(email: string): Promise<TripRow[]> {
  if (!email) return [];
  return withUnits(await db.select().from(s.bookings).where(eq(s.bookings.email, email)).orderBy(desc(s.bookings.checkIn)));
}

export async function tripByCode(code: string): Promise<TripRow | null> {
  const rows = await db.select().from(s.bookings).where(eq(s.bookings.code, code.toUpperCase().slice(0, 20)));
  return (await withUnits(rows))[0] ?? null;
}

/** The guest may see a booking with its personal link, or when signed in with the same email. */
export const canSee = (b: TripRow, guest: Guest | null, key?: string | null) =>
  keyMatches(key, b.accessKey) || (!!guest && !!b.email && guest.email === b.email);

export function tripState(b: TripRow, today: string): TripState {
  if ((b.status === "confirmed" || b.status === "paid") && b.checkOut <= today) return "done";
  return b.status;
}

/** 0 request sent · 1 confirmed · 2 paid · 3 the trip itself. */
export function tripStep(b: TripRow, today: string): number {
  if (b.status === "pending") return 0;
  if (b.checkIn <= today && (b.status === "confirmed" || b.status === "paid")) return 3;
  if (b.status === "paid" || (b.amountDue > 0 && b.amountPaid >= b.amountDue)) return 2;
  return 1;
}

export const isUpcoming = (b: TripRow, today: string) => b.checkOut > today && (b.status === "pending" || b.status === "confirmed" || b.status === "paid");
export const daysUntil = (b: TripRow, today: string) => nightsBetween(today, b.checkIn);
