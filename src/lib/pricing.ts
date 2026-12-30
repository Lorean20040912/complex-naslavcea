import { eachNight, nightsBetween } from "./dates";

/** What pricing needs to know about a unit and the extras. Safe to send to the browser. */
export type PriceUnit = {
  priceMode: "per_person" | "per_unit";
  priceSummer: number;
  priceWinter: number;
  /** Cold-season surcharge per room and night (rooms priced per bed). */
  winterFee?: number;
  breakfastIncluded?: boolean;
};
export type PriceExtra = {
  slug: string;
  price: number;
  mult: "per_person_night" | "per_person" | "per_stay";
};
/** Winter runs from `winterStart` to `winterEnd`, both "MM-DD" and inclusive; it may wrap the new year. */
export type Seasons = { winterStart: string; winterEnd: string };

export function isWinter(day: string, s: Seasons): boolean {
  const md = day.slice(5);
  return s.winterStart <= s.winterEnd
    ? md >= s.winterStart && md <= s.winterEnd
    : md >= s.winterStart || md <= s.winterEnd;
}

/** Breakfast is sold only with the rooms that do not include it. */
export const extraFits = (slug: string, unit: Pick<PriceUnit, "breakfastIncluded">) => slug !== "dejun" || !unit.breakfastIncluded;

export type Quote = {
  nights: number;
  winterNights: number;
  summerNights: number;
  lodging: number;
  extras: { slug: string; amount: number }[];
  extrasTotal: number;
  total: number;
};

export function quote(
  unit: PriceUnit,
  seasons: Seasons,
  checkIn: string,
  checkOut: string,
  guests: number,
  quantity: number,
  allExtras: PriceExtra[],
  chosen: string[],
): Quote {
  const nights = eachNight(checkIn, checkOut);
  const winterNights = nights.filter((d) => isWinter(d, seasons)).length;
  const summerNights = nights.length - winterNights;
  const mult = unit.priceMode === "per_person" ? guests : quantity;
  const lodging =
    (summerNights * unit.priceSummer + winterNights * unit.priceWinter) * mult + winterNights * (unit.winterFee ?? 0) * (unit.priceMode === "per_unit" ? quantity : 1);
  const n = nightsBetween(checkIn, checkOut);
  const extras = allExtras
    .filter((x) => chosen.includes(x.slug) && extraFits(x.slug, unit))
    .map((x) => ({
      slug: x.slug,
      amount: x.price * (x.mult === "per_person_night" ? guests * n : x.mult === "per_person" ? guests : 1),
    }));
  const extrasTotal = extras.reduce((t, x) => t + x.amount, 0);
  return { nights: n, winterNights, summerNights, lodging, extras, extrasTotal, total: lodging + extrasTotal };
}

export function amountDue(total: number, method: "card" | "sepa" | "arrival", part: "deposit" | "full", depositPct: number): number {
  if (method === "arrival") return 0;
  return part === "deposit" ? Math.round((total * depositPct) / 100) : total;
}

/**
 * Spreads the guests over several rooms booked together: everyone gets a bed, each room at least one guest,
 * filling the rooms in order. Returns null when they do not fit.
 */
export function splitGuests(capacities: number[], guests: number): number[] | null {
  const total = capacities.reduce((a, c) => a + c, 0);
  if (guests < capacities.length || guests > total) return null;
  const out = capacities.map(() => 1);
  let left = guests - capacities.length;
  for (let i = 0; i < capacities.length && left > 0; i++) {
    const add = Math.min(left, capacities[i] - 1);
    out[i] += add;
    left -= add;
  }
  return out;
}

/**
 * Several rooms of one guesthouse booked together: the rooms are priced one by one with their share of guests,
 * the extras once, for all the guests (they are attached to the first room).
 */
export function quoteMany(
  units: PriceUnit[],
  seasons: Seasons,
  checkIn: string,
  checkOut: string,
  split: number[],
  allExtras: PriceExtra[],
  chosen: string[],
): { rooms: Quote[]; total: Quote } {
  const guests = split.reduce((a, g) => a + g, 0);
  const rooms = units.map((u, i) => quote(u, seasons, checkIn, checkOut, split[i], 1, allExtras, []));
  const ex = quote(units[0], seasons, checkIn, checkOut, guests, 1, allExtras, chosen);
  rooms[0] = { ...rooms[0], extras: ex.extras, extrasTotal: ex.extrasTotal, total: rooms[0].lodging + ex.extrasTotal };
  const lodging = rooms.reduce((a, r) => a + r.lodging, 0);
  return { rooms, total: { ...ex, lodging, total: lodging + ex.extrasTotal } };
}
