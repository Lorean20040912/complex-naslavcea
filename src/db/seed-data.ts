/**
 * Starting data of the complex: the four guesthouses, their rooms, prices and photos (from the client's concept).
 * `seedIfEmpty` fills an empty database; `upgradeCatalog` brings an older database (one guesthouse,
 * booked as whole houses) to the four guesthouses with rooms, once. Both run at every server start.
 * Prices are in lei per 24 h; the host changes them in the admin panel.
 */
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import { eq, inArray } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import * as s from "./schema";
import { hashPassword } from "../lib/password";

type DB = LibSQLDatabase<typeof s>;
const t = (ro: string, ru: string, en: string) => ({ ro, ru, en });
const CATALOG = "2";

export const PROPERTIES = [
  { slug: "beciul-din-stanca", name: "La Beciul din Stâncă", sort: 1 },
  { slug: "casa-cu-paine-si-sare", name: "Casa cu Pâine și Sare", sort: 2 },
  { slug: "intre-ape-si-cer", name: "Între Ape și Cer", sort: 3 },
  { slug: "bobul-de-aur", name: "Bobul de Aur", sort: 4 },
] as const;
type PropSlug = (typeof PROPERTIES)[number]["slug"];

const AC = t("Aer condiționat", "Кондиционер", "Air conditioning");
const WIFI = t("Wi-Fi", "Wi-Fi", "Wi-Fi");
const BREAKFAST = t("Mic dejun inclus", "Завтрак включён", "Breakfast included");
const NO_BREAKFAST = t("Dejun la cerere: 100 lei de persoană", "Завтрак по запросу: 100 лей с человека", "Breakfast on request: 100 lei per person");
const BATH_YARD = t("Baie comună în curte (duș, boiler, WC, mașină de spălat)", "Общий санузел во дворе (душ, бойлер, WC, стиральная машина)", "Shared bathroom in the yard (shower, boiler, WC, washing machine)");
const BATH_TWO = t("Baie comună pentru 2 camere", "Общий санузел на 2 комнаты", "Bathroom shared by 2 rooms");
const BATH = t("Baie comună", "Общий санузел", "Shared bathroom");
const BATH_OWN = t("Baie separată", "Отдельный санузел", "Private bathroom");

const BEDS = {
  twoSingle: t("2 paturi de o persoană", "2 односпальные кровати", "2 single beds"),
  double: t("1 pat matrimonial", "1 двуспальная кровать", "1 double bed"),
  singleLejanca: t("1 pat de o persoană și o lejancă de 2 locuri", "1 односпальная кровать и лежанка на 2 места", "1 single bed and a traditional stove-bed for 2"),
  doubleSingle: t("1 pat matrimonial și 1 pat de o persoană", "1 двуспальная и 1 односпальная кровать", "1 double bed and 1 single bed"),
  doubleStove: t("1 pat matrimonial și loc pe cuptor", "1 двуспальная кровать и место на печи", "1 double bed and a place on the traditional stove"),
  doubleSofa: t("1 pat matrimonial și o canapea", "1 двуспальная кровать и диван", "1 double bed and a sofa"),
  twoDouble: t("2 paturi matrimoniale", "2 двуспальные кровати", "2 double beds"),
  fourSingle: t("4 paturi de o persoană", "4 односпальные кровати", "4 single beds"),
  nineSofas: t("9 canapele de o persoană", "9 односпальных диванов", "9 single sofa beds"),
  atticSofas: t("3 canapele duble și 3 canapele de o persoană", "3 двуспальных и 3 односпальных дивана", "3 double and 3 single sofa beds"),
};

const places = (n: number) => t(`${n} locuri`, `${n} ${n < 5 ? "места" : "мест"}`, `sleeps ${n}`);
const list = (...xs: { ro: string; ru: string; en: string }[]) => ({ ro: xs.map((x) => x.ro), ru: xs.map((x) => x.ru), en: xs.map((x) => x.en) });
const join = (a: { ro: string; ru: string; en: string }, b: { ro: string; ru: string; en: string }) => t(`${a.ro} · ${b.ro}`, `${a.ru} · ${b.ru}`, `${a.en} · ${b.en}`);

type Photo = [src: string, ro: string, ru: string, en: string];
type Room = {
  prop: PropSlug;
  slug: string;
  kind?: "house" | "dorm" | "camping";
  room: { ro: string; ru: string; en: string };
  tagline?: { ro: string; ru: string; en: string };
  beds: { ro: string; ru: string; en: string };
  capacity: number;
  stock?: number;
  priceMode: "per_person" | "per_unit";
  price: number;
  winter: number;
  winterFee?: number;
  breakfast: boolean;
  extra: { ro: string; ru: string; en: string }[];
  photos: Photo[];
  sort: number;
};

const room = (n: number) => t(`Camera nr. ${n}`, `Комната № ${n}`, `Room ${n}`);
const P1_BATH: Photo = ["p1-baie", "Baia comună din curte, cu duș, boiler și mașină de spălat", "Общий санузел во дворе: душ, бойлер и стиральная машина", "The shared bathroom in the yard, with shower, boiler and washing machine"];

/** Rooms from the client's concept: beds, places, price per 24 h, +200 lei per room in the cold season. */
export const ROOMS: Room[] = [
  {
    prop: "beciul-din-stanca", slug: "bs-camera-1", room: room(1), beds: BEDS.twoSingle, capacity: 2, priceMode: "per_unit", price: 800, winter: 1000, breakfast: true,
    extra: [BATH_YARD], sort: 11,
    photos: [["p1-camera-1", "Două paturi cu cuverturi vărgate și dantelă, sub scoarță cu trandafiri", "Две кровати с полосатыми покрывалами и кружевом под ковром с розами", "Two beds with striped covers and lace, under a rose-patterned rug"], P1_BATH],
  },
  {
    prop: "beciul-din-stanca", slug: "bs-camera-2", room: room(2), beds: BEDS.double, capacity: 2, priceMode: "per_unit", price: 800, winter: 1000, breakfast: true,
    extra: [BATH_YARD], sort: 12,
    photos: [["p1-camera-2", "Pat cu cuvertură roșie țesută, lângă fereastră, sub ștergare", "Кровать с красным тканым покрывалом у окна, над ней рушники", "A bed with a red woven cover by the window, under embroidered towels"], P1_BATH],
  },
  {
    prop: "beciul-din-stanca", slug: "bs-camera-3", room: room(3), beds: BEDS.singleLejanca, capacity: 3, priceMode: "per_unit", price: 800, winter: 1000, breakfast: true,
    extra: [BATH_YARD], sort: 13,
    photos: [["p1-camera-3", "Lejanca cu perne albe și scoarță țesută", "Лежанка с белыми подушками и тканым ковром", "The stove-bed with white pillows and a woven rug"], P1_BATH],
  },
  {
    prop: "beciul-din-stanca", slug: "bs-camera-4", room: room(4), tagline: t("În casa mică din curte", "В маленьком доме во дворе", "In the little house in the yard"),
    beds: BEDS.doubleSingle, capacity: 3, priceMode: "per_unit", price: 800, winter: 1000, breakfast: true, extra: [BATH_YARD], sort: 14,
    photos: [["p1-camera-4", "Odaia albastră din casa mică, cu cuptor tradițional și pat cu dantelă", "Голубая комната в маленьком доме: традиционная печь и кровать с кружевом", "The blue room of the little house, with a traditional stove and a lace-covered bed"], P1_BATH],
  },
  {
    prop: "casa-cu-paine-si-sare", slug: "ps-camera-1", room: room(1), beds: BEDS.doubleStove, capacity: 3, priceMode: "per_unit", price: 1000, winter: 1200, breakfast: true,
    extra: [BATH_TWO], sort: 21,
    photos: [["p2-camera-1", "Pat matrimonial sub scoarță cu trandafiri, masă cu față de masă croșetată", "Двуспальная кровать под ковром с розами, стол с вязаной скатертью", "A double bed under a rose rug, and a table with a crocheted cloth"]],
  },
  {
    prop: "casa-cu-paine-si-sare", slug: "ps-camera-2", room: room(2), beds: BEDS.double, capacity: 2, priceMode: "per_unit", price: 1000, winter: 1200, breakfast: true,
    extra: [t("Cuptor pentru copii", "Печь для детей", "Children's stove"), BATH_TWO], sort: 22,
    photos: [["p2-camera-2", "Pat cu cuvertură albă brodată și scoarță țesută pe perete", "Кровать с белым вышитым покрывалом и тканым ковром на стене", "A bed with a white embroidered cover and a woven rug on the wall"]],
  },
  {
    prop: "casa-cu-paine-si-sare", slug: "ps-camera-3", room: room(3), beds: BEDS.twoDouble, capacity: 4, priceMode: "per_unit", price: 1000, winter: 1200, breakfast: true,
    extra: [BATH_TWO], sort: 23,
    photos: [
      ["p2-camera-3", "Pat cu perne brodate și laviță cu scoarțe, sub tavan cu grinzi", "Кровать с вышитыми подушками и лавка с коврами под балками потолка", "A bed with embroidered pillows and a rug-covered bench under the beams"],
      ["p2-camera-3b", "Camera nr. 3, cu dulapul de lemn și ștergarele de pe perete", "Комната № 3: деревянный шкаф и рушники на стене", "Room 3, with the wooden cupboard and embroidered towels on the wall"],
    ],
  },
  {
    prop: "casa-cu-paine-si-sare", slug: "ps-camera-4", room: room(4), beds: BEDS.double, capacity: 2, priceMode: "per_unit", price: 1000, winter: 1200, breakfast: false,
    extra: [BATH_TWO], sort: 24,
    photos: [
      ["p2-camera-4", "Pat cu cuvertură croșetată sub o scoarță veche cu căprioară", "Кровать с вязаным покрывалом под старинным ковром с оленем", "A bed with a crocheted cover under an old rug with a deer"],
      ["p2-camera-4b", "Camera nr. 4, cu covor roșu țesut și tavan cu grinzi", "Комната № 4: красный тканый ковёр и потолок с балками", "Room 4, with a red woven rug and a beamed ceiling"],
    ],
  },
  {
    prop: "intre-ape-si-cer", slug: "ac-camera-1", room: room(1), beds: BEDS.doubleSofa, capacity: 3, priceMode: "per_unit", price: 1000, winter: 1200, breakfast: true,
    extra: [BATH_TWO], sort: 31,
    photos: [["p3-camera-1", "Pat matrimonial din lemn între scoarțe cu trandafiri", "Деревянная двуспальная кровать между коврами с розами", "A wooden double bed between rose-patterned rugs"]],
  },
  {
    prop: "intre-ape-si-cer", slug: "ac-camera-2", room: room(2), beds: BEDS.double, capacity: 2, priceMode: "per_unit", price: 1000, winter: 1200, breakfast: true,
    extra: [BATH_TWO], sort: 32,
    photos: [["p3-camera-2", "Odaie cu pereți albaștri, scoarță și ștergar cu flori", "Комната с голубыми стенами, ковром и рушником с цветами", "A room with blue walls, a woven rug and a flowered towel"]],
  },
  {
    prop: "intre-ape-si-cer", slug: "ac-podul-rural", kind: "dorm", room: t("Podul rural", "Сельский чердак", "The Rural Attic"),
    tagline: t("Mansardă pentru grupuri, cu plata pe loc", "Мансарда для групп, оплата за место", "An attic for groups, paid per place"),
    beds: BEDS.atticSofas, capacity: 9, stock: 9, priceMode: "per_person", price: 300, winter: 300, breakfast: false, extra: [BATH], sort: 33,
    photos: [
      ["p3-pod-1", "Podul de sub acoperiș, cu paturi albe de-a lungul pereților", "Чердак под крышей: белые постели вдоль стен", "The attic under the roof, with white beds along the walls"],
      ["p3-pod-2", "Culoarul din pod, cu preș vărgat între paturi", "Проход на чердаке с полосатой дорожкой между постелями", "The attic aisle, with a striped runner between the beds"],
    ],
  },
  {
    prop: "bobul-de-aur", slug: "ba-camera-1", room: room(1), beds: BEDS.fourSingle, capacity: 4, priceMode: "per_person", price: 300, winter: 300, winterFee: 200, breakfast: false,
    extra: [BATH_OWN], sort: 41,
    photos: [
      ["p4-camera-1", "Paturi de o persoană, cu perdele cu flori", "Односпальные кровати и шторы с цветами", "Single beds and flowered curtains"],
      ["p4-camera-1b", "Camera nr. 1, cu paturile făcute și aer condiționat", "Комната № 1: заправленные кровати и кондиционер", "Room 1, with made beds and air conditioning"],
    ],
  },
  {
    prop: "bobul-de-aur", slug: "ba-camera-2", room: room(2), beds: BEDS.fourSingle, capacity: 4, priceMode: "per_person", price: 300, winter: 300, winterFee: 200, breakfast: false,
    extra: [BATH_OWN], sort: 42,
    photos: [
      ["p4-camera-2", "Paturi de o persoană lângă un horn din cărămidă", "Односпальные кровати у кирпичного дымохода", "Single beds next to a brick chimney"],
      ["p4-camera-2b", "Camera nr. 2, cu perdele cu flori la ferestre", "Комната № 2, шторы с цветами на окнах", "Room 2, with flowered curtains at the windows"],
    ],
  },
];

const CAMPING = {
  name: t("Loc de cort", "Место для палатки", "Tent pitch"),
  tagline: t("Camping în ograda complexului", "Кемпинг во дворе комплекса", "Camping in the complex's yard"),
  rooms: t("10 locuri de cort", "10 мест для палаток", "10 tent pitches"),
  features: list(
    t("Cortul tău, până la 4 persoane", "Ваша палатка, до 4 человек", "Your own tent, up to 4 people"),
    t("Baie în curte și bucătărie comună", "Санузел во дворе и общая кухня", "Bathroom in the yard and shared kitchen"),
    t("Zonă de gătit și grătar în aer liber", "Зона для готовки и мангал под открытым небом", "Outdoor cooking area and barbecue"),
    NO_BREAKFAST,
  ),
};

const unitRow = (r: Room, propertyId: number) => ({
  propertyId,
  slug: r.slug,
  kind: r.kind ?? "house",
  name: join(t(PROPERTIES.find((p) => p.slug === r.prop)!.name, PROPERTIES.find((p) => p.slug === r.prop)!.name, PROPERTIES.find((p) => p.slug === r.prop)!.name), r.room),
  tagline: r.tagline ?? t("", "", ""),
  rooms: join(places(r.capacity), r.beds),
  features: list(r.beds, ...(r.kind === "dorm" ? [WIFI] : [AC, WIFI]), r.breakfast ? BREAKFAST : NO_BREAKFAST, ...r.extra),
  capacity: r.capacity,
  stock: r.stock ?? 1,
  priceMode: r.priceMode,
  priceSummer: r.price,
  priceWinter: r.winter,
  winterFee: r.winterFee ?? 0,
  breakfastIncluded: r.breakfast,
  sort: r.sort,
});

/** Settings, the host's account and the add-ons, on a brand-new database. */
export async function seedIfEmpty(db: DB) {
  const existing = await db.select().from(s.settings).limit(1);
  if (existing.length) return;

  await db.insert(s.settings).values([
    { key: "winterStart", value: "11-01" }, // DE CONFIRMAT
    { key: "winterEnd", value: "03-31" }, // DE CONFIRMAT
    { key: "depositPct", value: "50" },
    { key: "phone", value: "+373 69 26 24 23" },
    { key: "sepaHolder", value: "" },
    { key: "sepaIban", value: "" },
    { key: "sepaBank", value: "" },
  ]);
  const password = process.env.ADMIN_PASSWORD ?? randomBytes(9).toString("base64url");
  await db.insert(s.admins).values({ username: "gazda", displayName: "Gazda", passwordHash: hashPassword(password) });
  console.log("Date inițiale puse.");
  if (!process.env.ADMIN_PASSWORD) console.log(`Cont panou: gazda / ${password}  (notează parola; o poți schimba din panou)`);
}

/**
 * Brings the catalog to the four guesthouses with their rooms, once (setting `catalog`).
 * Older databases booked "Casa mare" and "Casa mică" as whole houses: those are hidden, not deleted,
 * so their bookings stay readable. Rooms that already exist (by slug) are left as the host edited them.
 */
export async function upgradeCatalog(db: DB) {
  const [done] = await db.select().from(s.settings).where(eq(s.settings.key, "catalog"));
  if (done?.value === CATALOG) return;

  await db.transaction(async (tx) => {
    const ids = {} as Record<PropSlug, number>;
    for (const p of PROPERTIES) {
      const [row] = await tx.select().from(s.properties).where(eq(s.properties.slug, p.slug));
      if (row) {
        await tx.update(s.properties).set({ name: t(p.name, p.name, p.name), sort: p.sort, active: true }).where(eq(s.properties.id, row.id));
        ids[p.slug] = row.id;
      } else {
        const [ins] = await tx.insert(s.properties).values({ slug: p.slug, name: t(p.name, p.name, p.name), sort: p.sort }).returning();
        ids[p.slug] = ins.id;
      }
    }

    await tx.update(s.units).set({ active: false }).where(inArray(s.units.slug, ["casa-mare", "casa-mica"]));

    const have = new Set((await tx.select({ slug: s.units.slug }).from(s.units)).map((u) => u.slug));
    for (const r of ROOMS) {
      if (have.has(r.slug)) continue;
      const [u] = await tx.insert(s.units).values(unitRow(r, ids[r.prop])).returning();
      await tx.insert(s.photos).values(r.photos.map(([src, ro, ru, en], i) => ({ unitId: u.id, src: `/img/${src}.webp`, alt: t(ro, ru, en), sort: i + 1 })));
    }

    const campingRow = {
      propertyId: ids["beciul-din-stanca"],
      kind: "camping" as const,
      ...CAMPING,
      capacity: 4,
      stock: 10,
      priceMode: "per_unit" as const,
      breakfastIncluded: false,
      sort: 15,
      active: true,
    };
    if (have.has("camping")) await tx.update(s.units).set(campingRow).where(eq(s.units.slug, "camping"));
    else {
      const [u] = await tx.insert(s.units).values({ ...campingRow, slug: "camping", priceSummer: 300, priceWinter: 300 }).returning();
      await tx.insert(s.photos).values([
        { unitId: u.id, src: "/img/p1-gatit.webp", alt: t("Vatra de foc cu bușteni de stat, lângă șopronul cu grătar", "Костровище с брёвнами-скамейками у навеса с мангалом", "The fire pit with log seats, next to the barbecue shelter"), sort: 1 },
        { unitId: u.id, src: "/img/p1-ograda.webp", alt: t("Masă cu față de masă albă în ograda pensiunii", "Стол с белой скатертью во дворе пансиона", "A table with a white cloth in the guesthouse yard"), sort: 2 },
      ]);
    }

    // Add-ons: breakfast for the rooms without it, the tasting in the North Cellar, the cart ride.
    const extras = [
      { slug: "dejun", name: t("Dejun", "Завтрак", "Breakfast"), price: 100, mult: "per_person_night" as const, sort: 1 },
      { slug: "degustare", name: t("Degustare în Beciul de la Nord", "Дегустация в Северном погребе", "Tasting in the North Cellar"), price: 250, mult: "per_person" as const, sort: 2 },
      { slug: "caruta", name: t("Plimbare cu căruța (1 oră)", "Прогулка на телеге (1 час)", "Horse-cart ride (1 hour)"), price: 500, mult: "per_stay" as const, sort: 3 },
    ];
    await tx.update(s.extras).set({ slug: "dejun" }).where(eq(s.extras.slug, "dejun-camping"));
    const haveX = new Set((await tx.select({ slug: s.extras.slug }).from(s.extras)).map((x) => x.slug));
    for (const x of extras) {
      if (haveX.has(x.slug)) await tx.update(s.extras).set({ name: x.name, mult: x.mult, sort: x.sort }).where(eq(s.extras.slug, x.slug));
      else await tx.insert(s.extras).values(x);
    }

    await tx.insert(s.settings).values({ key: "catalog", value: CATALOG }).onConflictDoUpdate({ target: s.settings.key, set: { value: CATALOG } });
  });
  console.log("Catalogul are acum cele 4 pensiuni cu camerele lor.");
}

/**
 * The client's prices of December 2026, once (setting `prices`): every room in the four guesthouses
 * costs 600 lei per person and night, breakfast included; the tent pitch stands on its own, with one price all year.
 */
export async function upgradePrices(db: DB) {
  const KEY = "prices", V = "1";
  const [done] = await db.select().from(s.settings).where(eq(s.settings.key, KEY));
  if (done?.value === V) return;
  await db.transaction(async (tx) => {
    for (const u of await tx.select().from(s.units).where(eq(s.units.kind, "house"))) {
      const fix = (xs: string[], from: string, to: string) => xs.map((x) => (x === from ? to : x));
      const f = u.features;
      await tx
        .update(s.units)
        .set({
          priceMode: "per_person",
          priceSummer: 600,
          priceWinter: 600,
          winterFee: 0,
          breakfastIncluded: true,
          features: { ro: fix(f.ro, NO_BREAKFAST.ro, BREAKFAST.ro), ru: fix(f.ru, NO_BREAKFAST.ru, BREAKFAST.ru), en: fix(f.en, NO_BREAKFAST.en, BREAKFAST.en) },
        })
        .where(eq(s.units.id, u.id));
    }
    const [c] = await tx.select().from(s.units).where(eq(s.units.slug, "camping"));
    if (c) await tx.update(s.units).set({ name: CAMPING.name, tagline: CAMPING.tagline, priceWinter: c.priceSummer }).where(eq(s.units.id, c.id));
    await tx.insert(s.settings).values({ key: KEY, value: V }).onConflictDoUpdate({ target: s.settings.key, set: { value: V } });
  });
  console.log("Prețurile: 600 lei de persoană cu dejun la toate camerele; locul de cort separat.");
}

/**
 * The attic, like the tent pitch, has one price all year: 300 lei per place, no breakfast.
 * Bobul de Aur: 1200 lei per room and night, no breakfast. Once (setting `prices2`).
 */
export async function upgradePrices2(db: DB) {
  const KEY = "prices2", V = "5";
  const [done] = await db.select().from(s.settings).where(eq(s.settings.key, KEY));
  if (done?.value === V) return;
  await db.transaction(async (tx) => {
    for (const u of await tx.select().from(s.units).where(eq(s.units.kind, "dorm")))
      await tx.update(s.units).set({ priceSummer: 300, priceWinter: 300, winterFee: 0, breakfastIncluded: false }).where(eq(s.units.id, u.id));
    for (const u of await tx.select().from(s.units).where(inArray(s.units.slug, ["ba-camera-1", "ba-camera-2"]))) {
      const fix = (xs: string[], from: string, to: string) => xs.map((x) => (x === from ? to : x));
      const f = u.features;
      await tx
        .update(s.units)
        .set({
          priceMode: "per_unit",
          priceSummer: 1200,
          priceWinter: 1200,
          winterFee: 0,
          breakfastIncluded: false,
          features: { ro: fix(f.ro, BREAKFAST.ro, NO_BREAKFAST.ro), ru: fix(f.ru, BREAKFAST.ru, NO_BREAKFAST.ru), en: fix(f.en, BREAKFAST.en, NO_BREAKFAST.en) },
        })
        .where(eq(s.units.id, u.id));
    }
    await tx.update(s.extras).set({ price: 100 }).where(eq(s.extras.slug, "dejun"));
    // Bike rental, with a placeholder price the host sets in the panel.
    const [bike] = await tx.select().from(s.extras).where(eq(s.extras.slug, "bicicleta"));
    if (!bike) await tx.insert(s.extras).values({ slug: "bicicleta", name: t("Închiriere bicicletă", "Прокат велосипеда", "Bike rental"), price: 100, mult: "per_stay", sort: 4 });
    // A place for a camper van, next to the tents; the price is a placeholder the host sets in the panel.
    const [camp] = await tx.select().from(s.units).where(eq(s.units.slug, "camping"));
    const [rv] = await tx.select().from(s.units).where(eq(s.units.slug, "casa-pe-roti"));
    if (camp && !rv) {
      const [u] = await tx
        .insert(s.units)
        .values({
          propertyId: camp.propertyId,
          slug: "casa-pe-roti",
          kind: "camping",
          name: t("Loc pentru casa pe roți", "Место для дома на колёсах", "Camper van pitch"),
          tagline: t("Lângă locurile de cort, în ograda complexului", "Рядом с местами для палаток, во дворе комплекса", "Next to the tent pitches, in the complex's yard"),
          rooms: t("1 loc pentru casa pe roți", "1 место для дома на колёсах", "1 camper van pitch"),
          features: list(
            t("Loc pentru casa dumneavoastră pe roți", "Место для вашего дома на колёсах", "A pitch for your camper van"),
            t("Baie în curte și bucătărie comună", "Санузел во дворе и общая кухня", "Bathroom in the yard and shared kitchen"),
            NO_BREAKFAST,
          ),
          capacity: camp.capacity,
          stock: 1,
          priceMode: "per_unit",
          priceSummer: camp.priceSummer,
          priceWinter: camp.priceSummer,
          breakfastIncluded: false,
          sort: camp.sort + 1,
        })
        .returning();
      const ph = await tx.select().from(s.photos).where(eq(s.photos.unitId, camp.id));
      if (ph.length) await tx.insert(s.photos).values(ph.map((p) => ({ unitId: u.id, src: p.src, alt: p.alt, sort: p.sort })));
    }
    await tx.insert(s.settings).values({ key: KEY, value: V }).onConflictDoUpdate({ target: s.settings.key, set: { value: V } });
  });
}

/**
 * Casa cu Pâine și Sare, as the host described the rooms (setting `rooms3`, once):
 * room 1 sleeps 3 (a double bed and a place on the stove), room 3 sleeps 4 (2 double beds), room 4 sleeps 2 (1 double bed).
 */
export async function upgradeRooms3(db: DB) {
  const KEY = "rooms3", V = "4";
  const [done] = await db.select().from(s.settings).where(eq(s.settings.key, KEY));
  if (done?.value === V) return;
  const beds = Object.values(BEDS);
  const plan: [string, number, (typeof beds)[number]][] = [
    ["ps-camera-1", 3, BEDS.doubleStove],
    ["ps-camera-3", 4, BEDS.twoDouble],
    ["ps-camera-4", 2, BEDS.double],
    ["ac-camera-1", 3, BEDS.doubleSofa],
    ["ac-podul-rural", 9, BEDS.atticSofas],
  ];
  await db.transaction(async (tx) => {
    for (const [slug, capacity, bed] of plan) {
      const [u] = await tx.select().from(s.units).where(eq(s.units.slug, slug));
      if (!u) continue;
      const fix = (xs: string[], lang: "ro" | "ru" | "en") => xs.map((x) => (beds.some((b) => b[lang] === x) ? bed[lang] : x));
      await tx
        .update(s.units)
        .set({ capacity, rooms: join(places(capacity), bed), features: { ro: fix(u.features.ro, "ro"), ru: fix(u.features.ru, "ru"), en: fix(u.features.en, "en") } })
        .where(eq(s.units.id, u.id));
    }
    await tx.insert(s.settings).values({ key: KEY, value: V }).onConflictDoUpdate({ target: s.settings.key, set: { value: V } });
  });
}

/** The panoramic gazebo of Între Ape și Cer, booked on its own by the day; a placeholder price the host sets (setting `foisor`, once). */
export async function upgradeFoisor(db: DB) {
  const KEY = "foisor", V = "1";
  const [done] = await db.select().from(s.settings).where(eq(s.settings.key, KEY));
  if (done?.value === V) return;
  await db.transaction(async (tx) => {
    const [p] = await tx.select().from(s.properties).where(eq(s.properties.slug, "intre-ape-si-cer"));
    const [have] = await tx.select().from(s.units).where(eq(s.units.slug, "foisor"));
    if (p && !have) {
      const [u] = await tx
        .insert(s.units)
        .values({
          propertyId: p.id,
          slug: "foisor",
          kind: "camping",
          name: t("Foișor panoramic", "Панорамная беседка", "Panoramic gazebo"),
          tagline: t("40 de locuri, cu vedere spre Nistru", "40 мест с видом на Днестр", "40 seats, overlooking the Dniester"),
          rooms: t("40 de locuri la mese", "40 мест за столами", "40 seats at the tables"),
          features: list(
            t("Pentru mese în aer liber, aniversări și întâlniri", "Для обедов на воздухе, юбилеев и встреч", "For outdoor meals, celebrations and gatherings"),
            t("Vedere spre Nistru", "Вид на Днестр", "View over the Dniester"),
          ),
          capacity: 40,
          stock: 1,
          priceMode: "per_unit",
          priceSummer: 1000,
          priceWinter: 1000,
          breakfastIncluded: false,
          sort: 34,
        })
        .returning();
      const pics: Photo[] = [
        ["s-foisor-2", "Foișorul cu mese lungi și perdele albe", "Беседка с длинными столами и белыми занавесками", "The gazebo with long tables and white curtains"],
        ["s-foisor-6", "Terasa cu balustradă de lemn deasupra văii", "Терраса с деревянными перилами над долиной", "The terrace with a wooden railing above the valley"],
      ];
      await tx.insert(s.photos).values(pics.map(([src, ro, ru, en], i) => ({ unitId: u.id, src: `/img/${src}.webp`, alt: t(ro, ru, en), sort: i + 1 })));
    }
    await tx.insert(s.settings).values({ key: KEY, value: V }).onConflictDoUpdate({ target: s.settings.key, set: { value: V } });
  });
}

/** Bobul de Aur: each room has its own bathroom (setting `bath`, once). */
export async function upgradeBath(db: DB) {
  const KEY = "bath", V = "1";
  const [done] = await db.select().from(s.settings).where(eq(s.settings.key, KEY));
  if (done?.value === V) return;
  await db.transaction(async (tx) => {
    for (const u of await tx.select().from(s.units).where(inArray(s.units.slug, ["ba-camera-1", "ba-camera-2"]))) {
      const fix = (xs: string[], lang: "ro" | "ru" | "en") => xs.map((x) => (x === BATH_TWO[lang] ? BATH_OWN[lang] : x));
      await tx.update(s.units).set({ features: { ro: fix(u.features.ro, "ro"), ru: fix(u.features.ru, "ru"), en: fix(u.features.en, "en") } }).where(eq(s.units.id, u.id));
    }
    await tx.insert(s.settings).values({ key: KEY, value: V }).onConflictDoUpdate({ target: s.settings.key, set: { value: V } });
  });
}

/** Camping and the camper van pitch show no photo until the complex has one of its own (setting `campPhotos`, once). */
export async function upgradeCampPhotos(db: DB) {
  const KEY = "campPhotos", V = "1";
  const [done] = await db.select().from(s.settings).where(eq(s.settings.key, KEY));
  if (done?.value === V) return;
  await db.transaction(async (tx) => {
    const ids = (await tx.select({ id: s.units.id }).from(s.units).where(inArray(s.units.slug, ["camping", "casa-pe-roti"]))).map((u) => u.id);
    if (ids.length) await tx.delete(s.photos).where(inArray(s.photos.unitId, ids));
    await tx.insert(s.settings).values({ key: KEY, value: V }).onConflictDoUpdate({ target: s.settings.key, set: { value: V } });
  });
}

/** The advance is 50% (setting `deposit50`, once); the host can still change it in the panel. */
export async function upgradeDeposit(db: DB) {
  const KEY = "deposit50", V = "1";
  const [done] = await db.select().from(s.settings).where(eq(s.settings.key, KEY));
  if (done?.value === V) return;
  await db.transaction(async (tx) => {
    await tx.insert(s.settings).values({ key: "depositPct", value: "50" }).onConflictDoUpdate({ target: s.settings.key, set: { value: "50" } });
    await tx.insert(s.settings).values({ key: KEY, value: V }).onConflictDoUpdate({ target: s.settings.key, set: { value: V } });
  });
}

/** The cart ride is hidden for now (setting `noCart`, once); the host's bookings that had it keep its name. */
export async function upgradeNoCart(db: DB) {
  const KEY = "noCart", V = "1";
  const [done] = await db.select().from(s.settings).where(eq(s.settings.key, KEY));
  if (done?.value === V) return;
  await db.transaction(async (tx) => {
    await tx.update(s.extras).set({ active: false }).where(eq(s.extras.slug, "caruta"));
    await tx.insert(s.settings).values({ key: KEY, value: V }).onConflictDoUpdate({ target: s.settings.key, set: { value: V } });
  });
}

/** The attic (Podul rural) is closed in winter (setting `summerOnly`, once). */
export async function upgradeSummerOnly(db: DB) {
  const KEY = "summerOnly", V = "1";
  const [done] = await db.select().from(s.settings).where(eq(s.settings.key, KEY));
  if (done?.value === V) return;
  await db.transaction(async (tx) => {
    await tx.update(s.units).set({ summerOnly: true }).where(eq(s.units.slug, "ac-podul-rural"));
    await tx.insert(s.settings).values({ key: KEY, value: V }).onConflictDoUpdate({ target: s.settings.key, set: { value: V } });
  });
}
