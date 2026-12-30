import type { Dict } from "./i18n";

type U = { kind: "house" | "dorm" | "camping"; capacity: number; stock: number; priceMode: "per_person" | "per_unit"; breakfastIncluded?: boolean; slug?: string; summerOnly?: boolean };

/** How many people one booking can bring: a room's places, all free attic places, or every tent full. */
export const maxPeople = (u: U) => (u.kind === "dorm" ? u.stock : u.kind === "camping" ? u.capacity * u.stock : u.capacity);

/** "La Beciul din Stâncă · Camera nr. 1" → "Camera nr. 1": inside a guesthouse's own page the name is enough. */
export const shortName = (name: string) => name.split(" · ").pop() ?? name;
export const houseName = (name: string) => (name.includes(" · ") ? name.split(" · ")[0] : "");

/** "/ cameră / noapte", "/ persoană / noapte" or "/ cort / noapte", plus "· cu dejun inclus" where breakfast is in the price. */
export const perWord = (u: U, d: Dict) =>
  (u.priceMode === "per_person" ? d.houses.perPersonNight : u.kind === "camping" ? (u.slug === "casa-pe-roti" ? d.houses.perPlaceNight : u.slug === "foisor" ? d.houses.perDay : d.houses.perTentNight) : d.houses.perRoomNight) +
  (u.breakfastIncluded ? ` ${d.houses.withBreakfast}` : u.kind !== "camping" ? ` ${d.houses.noBreakfast}` : "") +
  (u.summerOnly ? ` ${d.houses.closedWinter}` : "");
