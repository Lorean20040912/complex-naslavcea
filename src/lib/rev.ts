import "server-only";
import { randomBytes } from "node:crypto";

/**
 * A version number for each part of the data. Every change bumps the part it touched,
 * so an open panel asks "what changed?" in a few bytes and downloads only that part.
 * One server process: the numbers live in memory; after a restart `boot` differs and the panel takes everything again.
 */
export const PARTS = ["bookings", "days", "catalog", "settings"] as const;
export type Part = (typeof PARTS)[number];
export type Revs = { boot: string } & Record<Part, number>;

const g = globalThis as unknown as { __revs?: Revs };
const revs: Revs = (g.__revs ??= { boot: randomBytes(4).toString("hex"), bookings: 1, days: 1, catalog: 1, settings: 1 });

export function touch(...parts: Part[]) {
  for (const p of parts) revs[p]++;
}

export const currentRevs = (): Revs => ({ ...revs });

/** Parts that differ from what the panel already has (all of them after a restart). */
export function changedSince(known: Partial<Revs> | null | undefined): Part[] {
  if (!known || known.boot !== revs.boot) return [...PARTS];
  return PARTS.filter((p) => known[p] !== revs[p]);
}
