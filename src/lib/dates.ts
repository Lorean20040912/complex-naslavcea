/** Dates are plain "YYYY-MM-DD" strings, computed in UTC so time zones never shift a day. */

export const DAY_MS = 86_400_000;

export function parseDay(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function fmtDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(s: string, n: number): string {
  return fmtDay(new Date(parseDay(s).getTime() + n * DAY_MS));
}

export function nightsBetween(a: string, b: string): number {
  return Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / DAY_MS);
}

/** Every night of a stay: from check-in up to the day before check-out. */
export function eachNight(a: string, b: string): string[] {
  const out: string[] = [];
  for (let d = a; d < b; d = addDays(d, 1)) out.push(d);
  return out;
}

export function isValidDay(s: unknown): s is string {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return fmtDay(parseDay(s)) === s;
}

/** Today in Moldova, whatever the server's own clock zone is. */
export function todayInMoldova(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Chisinau" }).format(now);
}

/** The guest gets the whole advance back when cancelling at least this many days before arrival. */
export const FREE_CANCEL_DAYS = 15;
/** The last day of free cancellation for an arrival day. */
export const freeCancelUntil = (checkIn: string) => addDays(checkIn, -FREE_CANCEL_DAYS);
