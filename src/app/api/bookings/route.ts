import { NextResponse, after, type NextRequest } from "next/server";
import { randomBytes, randomInt } from "node:crypto";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { getSiteData, getSettings, isFree } from "@/lib/data";
import { addDays, isValidDay, nightsBetween, todayInMoldova } from "@/lib/dates";
import { amountDue, quote } from "@/lib/pricing";
import { email, hostEmail } from "@/lib/notify";
import { esc, sendTelegram, siteUrl } from "@/lib/telegram";
import { mailOnce } from "@/lib/mail";
import { eq } from "drizzle-orm";
import { touch } from "@/lib/rev";
import { lei, locales } from "@/lib/i18n";

const Body = z.object({
  unit: z.string().max(60),
  checkIn: z.string().refine(isValidDay),
  checkOut: z.string().refine(isValidDay),
  guests: z.number().int().min(1).max(60),
  quantity: z.number().int().min(1).max(30).default(1),
  extras: z.array(z.string().max(60)).max(20).default([]),
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(6).max(40),
  email: z.email().max(200).transform((e) => e.trim().toLowerCase()),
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
  // Tents are chosen by number; in the attic every guest takes one place; a room is one.
  const quantity = unit.kind === "camping" ? b.quantity : unit.kind === "dorm" ? b.guests : 1;
  if (b.guests > unit.capacity * quantity || b.guests < unit.minGuests) return fail("guests");
  if (quantity > unit.stock) return fail("quantity");
  if ((b.payMethod === "card" && !site.cardEnabled) || (b.payMethod === "sepa" && !site.sepaEnabled)) return fail("method");

  const q = quote(unit, site.seasons, b.checkIn, b.checkOut, b.guests, quantity, site.extras, b.extras);
  const due = amountDue(q.total, b.payMethod, b.payPart, site.depositPct);
  const extrasSaved = q.extras.map((x) => ({
    slug: x.slug,
    name: site.extras.find((e) => e.slug === x.slug)!.name.ro,
    amount: x.amount,
  }));

  // Check and insert in one write transaction, so two guests can never take the same last place.
  const code = newCode();
  const accessKey = randomBytes(16).toString("hex");
  const created = await db.transaction(
    async (tx) => {
      if (!(await isFree(unit.id, unit.stock, b.checkIn, b.checkOut, quantity, tx))) return false;
      await tx.insert(s.bookings).values({
        code,
        unitId: unit.id,
        checkIn: b.checkIn,
        checkOut: b.checkOut,
        guests: b.guests,
        quantity,
        name: b.name,
        phone: b.phone,
        email: b.email,
        message: b.message,
        lang: b.lang,
        extras: extrasSaved,
        lodging: q.lodging,
        total: q.total,
        payMethod: b.payMethod,
        payPart: b.payPart,
        amountDue: due,
        // Card payments are confirmed by the bank callback; until then every booking waits for the host.
        status: "pending",
        createdAt: new Date().toISOString(),
        accessKey,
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
      `${unit.name.ro}${quantity > 1 ? ` × ${quantity}` : ""}: ${b.checkIn} → ${b.checkOut} (${n} nopți), ${b.guests} oaspeți`,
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
      `🏡 <b>${esc(unit.name.ro)}</b>${quantity > 1 ? ` × ${quantity}` : ""}`,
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
