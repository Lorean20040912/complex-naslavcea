"use client";

import { eachNight } from "@/lib/dates";

const cache = new Map<string, Promise<Set<string>>>();

/** Nights that cannot be booked for a unit. Cached for the page visit; `fresh` asks the server again. */
export function getBusy(unit: string, fresh = false): Promise<Set<string>> {
  if (fresh || !cache.has(unit)) {
    const p = fetch(`/api/busy?unit=${encodeURIComponent(unit)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { busy: [] }))
      .then((j: { busy: string[] }) => new Set(j.busy));
    cache.set(unit, p);
    p.catch(() => cache.delete(unit));
  }
  return cache.get(unit)!;
}

export const rangeFree = (busy: Set<string>, a: string, b: string) => eachNight(a, b).every((d) => !busy.has(d));
