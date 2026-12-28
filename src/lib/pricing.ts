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
