import { NextResponse, after, type NextRequest } from "next/server";
import { randomBytes, randomInt } from "node:crypto";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { getSiteData, getSettings, isFree } from "@/lib/data";
import { addDays, isValidDay, nightsBetween, todayInMoldova } from "@/lib/dates";
import { amountDue, quote, quoteMany, splitGuests } from "@/lib/pricing";
import { email, hostEmail } from "@/lib/notify";
import { esc, sendTelegram, siteUrl } from "@/lib/telegram";
import { mailOnce } from "@/lib/mail";
import { eq } from "drizzle-orm";
import { touch } from "@/lib/rev";
import { lei, locales } from "@/lib/i18n";

const Body = z.object({
  unit: z.string().max(60),
  // Several rooms of one guesthouse at once (the whole guesthouse or some of its rooms); `unit` is then the first.
  units: z.array(z.string().max(60)).max(12).optional(),
  checkIn: z.string().refine(isValidDay),
  checkOut: z.string().refine(isValidDay),
  guests: z.number().int().min(1).max(60),
  quantity: z.number().int().min(1).max(30).default(1),
  extras: z.array(z.string().max(60)).max(20).default([]),
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(6).max(40),
  // Not everyone has an email: then the host simply calls.
  email: z.union([z.literal(""), z.email().max(200)]).default("").transform((e) => e.trim().toLowerCase()),
  message: z.string().max(2000).default(""),
  payMethod: z.enum(["card", "sepa", "arrival"]),
  payPart: z.enum(["deposit", "full"]),
  lang: z.enum(locales),
  website: z.string().max(0).optional(), // honeypot: people never fill it
});

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () => "BS-" + Array.from({ length: 5 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: NextRequest) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("invalid");
  const b = parsed.data;

  const today = todayInMoldova();
  const n = nightsBetween(b.checkIn, b.checkOut);
  if (b.checkIn < today || n < 1 || n > 60 || b.checkIn > addDays(today, 400)) return fail("dates");

  const site = await getSiteData();
  const unit = site.units.find((u) => u.slug === b.unit);
  if (!unit) return fail("unit");
  if ((b.payMethod === "card" && !site.cardEnabled) || (b.payMethod === "sepa" && !site.sepaEnabled)) return fail("method");

  // One room, tent place or attic bed, or several rooms of the same guesthouse together.
  const slugs = b.units && b.units.length > 1 ? [...new Set(b.units)] : [unit.slug];
  const units = slugs.map((x) => site.units.find((u) => u.slug === x));
  if (units.some((u) => !u)) return fail("unit");
  const rooms = units as NonNullable<(typeof units)[number]>[];
  if (rooms.length > 1 && rooms.some((u) => u.kind !== "house" || u.property !== rooms[0].property)) return fail("unit");

  type Row = { unit: (typeof rooms)[number]; quantity: number; guests: number; lodging: number; total: number; extras: { slug: string; amount: number }[] };
  let rows: Row[];
  let q: { total: number; extras: { slug: string; amount: number }[] };
  if (rooms.length === 1) {
    // Tents are chosen by number; in the attic every guest takes one place; a room is one.
    const quantity = unit.kind === "camping" ? b.quantity : unit.kind === "dorm" ? b.guests : 1;
    if (b.guests > unit.capacity * quantity || b.guests < unit.minGuests) return fail("guests");
    if (quantity > unit.stock) return fail("quantity");
    const one = quote(unit, site.seasons, b.checkIn, b.checkOut, b.guests, quantity, site.extras, b.extras);
    rows = [{ unit, quantity, guests: b.guests, lodging: one.lodging, total: one.total, extras: one.extras }];
    q = one;
  } else {
    const split = splitGuests(rooms.map((u) => u.capacity), b.guests);
    if (!split) return fail("guests");
    const m = quoteMany(rooms, site.seasons, b.checkIn, b.checkOut, split, site.extras, b.extras);
    rows = rooms.map((u, i) => ({ unit: u, quantity: 1, guests: split[i], lodging: m.rooms[i].lodging, total: m.rooms[i].total, extras: m.rooms[i].extras }));
    q = m.total;
  }
  const extraName = (slug: string) => site.extras.find((e) => e.slug === slug)!.name.ro;
  const extrasSaved = q.extras.map((x) => ({ slug: x.slug, name: extraName(x.slug), amount: x.amount }));
  const dues = rows.map((r) => amountDue(r.total, b.payMethod, b.payPart, site.depositPct));
  const due = dues.reduce((a, x) => a + x, 0);

  // Check and insert in one write transaction, so two guests can never take the same last place.
  const codes = rows.map(() => newCode());
  const code = codes[0];
  const accessKey = randomBytes(16).toString("hex");
  const created = await db.transaction(
    async (tx) => {
      for (const r of rows) if (!(await isFree(r.unit.id, r.unit.stock, b.checkIn, b.checkOut, r.quantity, tx))) return false;
      for (const [i, r] of rows.entries())
        await tx.insert(s.bookings).values({
          code: codes[i],
          unitId: r.unit.id,
          checkIn: b.checkIn,
          checkOut: b.checkOut,
          guests: r.guests,
          quantity: r.quantity,
          name: b.name,
          phone: b.phone,
          email: b.email,
          message: b.message,
          lang: b.lang,
          extras: r.extras.map((x) => ({ slug: x.slug, name: extraName(x.slug), amount: x.amount })),
          lodging: r.lodging,
          total: r.total,
          payMethod: b.payMethod,
          payPart: b.payPart,
          amountDue: dues[i],
          // Card payments are confirmed by the bank callback; until then every booking waits for the host.
          status: "pending",
          createdAt: new Date().toISOString(),
          accessKey,
          groupCode: rows.length > 1 ? code : "",
        });
      return true;
    },
    { behavior: "immediate" },
  );
  if (!created) return fail("taken", 409);
  touch("bookings");

  const st = await getSettings();
  const sepa =
    b.payMethod === "sepa" ? { holder: st.sepaHolder ?? "", iban: st.sepaIban ?? "", bank: st.sepaBank ?? "", reference: code } : null;

  after(async () => {
    const lines = [
      `Rezervare nouă ${code}`,
      ...rows.map((r) => `${r.unit.name.ro}${r.quantity > 1 ? ` × ${r.quantity}` : ""}: ${b.checkIn} → ${b.checkOut} (${n} nopți), ${r.guests} oaspeți`),
      rows.length > 1 ? `Împreună: ${rows.length} camere, codurile ${codes.join(", ")}` : "",
      `${b.name}, ${b.phone}${b.email ? ", " + b.email : ""}`,
      `Total ${lei(q.total, "ro")} · plată: ${b.payMethod === "sepa" ? "transfer SEPA" : b.payMethod === "card" ? "card" : "la sosire"}`,
      extrasSaved.length ? `Extra: ${extrasSaved.map((x) => x.name).join(", ")}` : "",
      b.message ? `Mesaj: ${b.message}` : "",
    ].filter(Boolean);
    // The same on Telegram, easier to read at a glance, with a button straight to the bookings in the panel.
    const WD = ["duminică", "luni", "marți", "miercuri", "joi", "vineri", "sâmbătă"];
    const MON = ["ianuarie", "februarie", "martie", "aprilie", "mai", "iunie", "iulie", "august", "septembrie", "octombrie", "noiembrie", "decembrie"];
    const day = (d: string) => {
      const x = new Date(d + "T12:00:00Z");
      return `${WD[x.getUTCDay()]}, ${x.getUTCDate()} ${MON[x.getUTCMonth()]}`;
    };
    const pay = b.payMethod === "sepa" ? "transfer bancar" : b.payMethod === "card" ? "card" : "la sosire";
    const tg = [
      `🔔 <b>Rezervare nouă</b> · <code>${code}</code>`,
      "",
      ...rows.map((r) => `🏡 <b>${esc(r.unit.name.ro)}</b>${r.quantity > 1 ? ` × ${r.quantity}` : ""}${rows.length > 1 ? ` · ${r.guests} pers. · <code>${codes[rows.indexOf(r)]}</code>` : ""}`),
      rows.length > 1 ? `🔗 ${rows.length} camere rezervate împreună` : "",
      `📅 ${day(b.checkIn)} → ${day(b.checkOut)} · ${n} ${n > 1 ? "nopți" : "noapte"}`,
      `👥 ${b.guests} ${b.guests > 1 ? "persoane" : "persoană"}`,
      "",
      `👤 <b>${esc(b.name)}</b>`,
      `📞 ${esc(b.phone)}`,
      b.email ? `✉️ ${esc(b.email)}` : "",
      "",
      `💰 Total <b>${esc(lei(q.total, "ro"))}</b> · plată ${pay}`,
      extrasSaved.length ? `➕ ${esc(extrasSaved.map((x) => x.name).join(", "))}` : "",
      b.message ? `💬 <i>${esc(b.message)}</i>` : "",
      "",
      "Confirmați sau refuzați în panou.",
    ]
      .filter((l, k, all) => l !== "" || (all[k - 1] !== "" && k > 0))
      .join("\n");
    await Promise.allSettled([
      sendTelegram(tg, { text: "📋 Deschide rezervările", url: `${siteUrl()}/admin?v=rez` }),
      email(hostEmail(), `Rezervare nouă ${code}`, lines.join("\n")),
      (async () => {
        const [row] = await db.select().from(s.bookings).where(eq(s.bookings.code, code));
        if (row) await mailOnce(row, "received");
      })(),
    ]);
  });

  const link = `/${b.lang}/rezervari/${code}?k=${accessKey}`;
  return NextResponse.json({ code, total: q.total, amountDue: due, status: "pending", sepa, link });
}
