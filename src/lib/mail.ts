import "server-only";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { and, eq, gte, inArray, ne } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { nightsBetween, parseDay, todayInMoldova } from "./dates";
import { getSettings } from "./data";
import { siteUrl } from "./guest";
import { fill, getDict, hasLocale, lei, type Locale } from "./i18n";

/**
 * Emails to guests. With RESEND_API_KEY and MAIL_FROM set they go out through Resend;
 * without them each email is saved as an .html file in an "emailuri" folder next to the database,
 * so the demo can still show exactly what the guest would receive.
 */

type Booking = typeof s.bookings.$inferSelect;
export type MailKind = "received" | "confirmed" | "paid" | "refused" | "cancelled" | "pay" | "trip";

const RED = "#1f4a35";
const INK = "#1f2a24";
const MUTE = "#5e675f";
const PLACE = encodeURIComponent("Naslavcea, Ocnița, Moldova");
export const ROUTE_URL = `https://www.google.com/maps/dir/?api=1&destination=${PLACE}`;

const esc = (t: string) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const intlLocale: Record<Locale, string> = { ro: "ro-RO", ru: "ru-RU", en: "en-GB" };
/** "vineri, 3 ianuarie 2027" in the guest's language. */
export function longDate(day: string, lang: Locale): string {
  return parseDay(day).toLocaleDateString(intlLocale[lang], { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

export function bookingLink(b: Pick<Booking, "code" | "accessKey" | "lang">): string {
  const lang = hasLocale(b.lang) ? b.lang : "ro";
  return `${siteUrl()}/${lang}/rezervari/${b.code}?k=${b.accessKey}`;
}

export async function sendEmail(to: string, subject: string, html: string, text: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM;
  if (!to) return false;
  if (!key || !from) {
    saveToOutbox(to, subject, html);
    return true;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ from, to, subject, html, text, reply_to: process.env.HOST_EMAIL || undefined }),
    });
    if (!res.ok) console.error("Emailul nu a plecat:", res.status, await res.text());
    return res.ok;
  } catch (e) {
    console.error("Emailul nu a plecat:", e);
    return false;
  }
}

function saveToOutbox(to: string, subject: string, html: string) {
  try {
    const dbUrl = process.env.DATABASE_URL ?? "file:data/site.db";
    const dir = join(dirname(resolve(dbUrl.replace(/^file:/, ""))), "emailuri");
    mkdirSync(dir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const safe = (t: string) => t.replace(/[^\p{L}\p{N}@.-]+/gu, "_").slice(0, 60);
    writeFileSync(join(dir, `${stamp}_${safe(to)}_${safe(subject)}.html`), html);
    console.log(`[email salvat, Resend neconfigurat] către ${to}: ${subject}`);
  } catch (e) {
    console.error("Nu am putut salva emailul:", e);
  }
}

/** The common frame: name of the complex, a green line, the content, the phone at the bottom. */
function frame(lang: Locale, body: string, phone: string): string {
  const d = getDict(lang);
  return `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#eef0e6;font-family:Georgia,'Times New Roman',serif;color:${INK}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef0e6;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#f7f4ee;border-radius:14px;overflow:hidden;border-top:6px solid ${RED}">
<tr><td style="padding:26px 28px 8px;font-size:22px;font-weight:bold">Complex Turistic Rural Naslavcea<div style="font:14px Arial,sans-serif;color:${MUTE};margin-top:4px">Naslavcea · Ocnița</div></td></tr>
<tr><td style="padding:8px 28px 26px;font:16px/1.55 Arial,sans-serif">${body}</td></tr>
<tr><td style="padding:16px 28px;background:#eef0e6;font:13px/1.5 Arial,sans-serif;color:${MUTE}">
${phone ? `☎ <a href="tel:${esc(phone.replace(/\s/g, ""))}" style="color:${INK}">${esc(phone)}</a><br>` : ""}${esc(d.contact.addressText.replace("\n", ", "))}<br>${esc(d.mail.footer)}</td></tr>
</table></td></tr></table></body></html>`;
}

const button = (href: string, label: string) =>
  `<p style="margin:22px 0"><a href="${esc(href)}" style="display:inline-block;background:${RED};color:#fff;text-decoration:none;font-weight:bold;padding:14px 22px;border-radius:10px;font-size:17px">${esc(label)}</a></p>`;

/** The email for one moment of a booking, in the language the guest booked in. */
export async function bookingMail(b: Booking, kind: MailKind) {
  const lang: Locale = hasLocale(b.lang) ? b.lang : "ro";
  const d = getDict(lang);
  const t = d.trips;
  const [unit] = await db.select().from(s.units).where(eq(s.units.id, b.unitId));
  const st = await getSettings();
  const phone = st.phone ?? "";
  const today = todayInMoldova();
  const days = Math.max(0, nightsBetween(today, b.checkIn));
  const left = Math.max(0, b.amountDue - b.amountPaid);
  const n = nightsBetween(b.checkIn, b.checkOut);
  const plural = new Intl.PluralRules(intlLocale[lang]).select(n);
  const nightWord = plural === "one" ? d.booking.night : plural === "few" ? d.booking.nightsFew : d.booking.nights;

  const m = d.mail[kind];
  const subject =
    kind === "trip" && days <= 1 ? d.mail.trip.subjectTomorrow : fill(m.subject, { code: b.code, days, amount: lei(left, lang) });
  const lead = fill(m.lead, { days, amount: lei(left, lang) });

  const rows: [string, string][] = [
    [t.code, b.code],
    [t.where, unit ? unit.name[lang] + (b.quantity > 1 ? ` × ${b.quantity}` : "") : ""],
    [t.when, `${longDate(b.checkIn, lang)} – ${longDate(b.checkOut, lang)} (${n} ${nightWord})`],
    [t.guests, String(b.guests)],
    [t.total, lei(b.total, lang)],
  ];
  if (b.amountPaid > 0) rows.push([t.paid, lei(b.amountPaid, lang)]);
  if (left > 0 && kind !== "refused" && kind !== "cancelled") rows.push([t.left, lei(left, lang)]);

  const table = `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border:1px solid #e4d9c7;border-radius:10px;margin:16px 0;font-size:15px">${rows
    .map(
      ([k, v], i) =>
        `<tr><td style="padding:10px 14px;color:${MUTE};${i ? "border-top:1px solid #e4d9c7;" : ""}width:42%">${esc(k)}</td><td style="padding:10px 14px;font-weight:bold;${i ? "border-top:1px solid #e4d9c7;" : ""}">${esc(v)}</td></tr>`,
    )
    .join("")}</table>`;

  let extra = "";
  const wantsPay = (kind === "received" || kind === "confirmed" || kind === "pay") && left > 0;
  if (wantsPay && b.payMethod === "sepa" && st.sepaIban) {
    extra += `<div style="background:#fff;border-left:4px solid ${RED};padding:12px 14px;margin:14px 0;font-size:15px"><b>${esc(t.sepaTitle)}</b><br>${esc(st.sepaHolder ?? "")}<br>IBAN: <b>${esc(st.sepaIban)}</b><br>${esc(st.sepaBank ?? "")}<br>${esc(t.reference)}: <b>${esc(b.code)}</b></div>`;
  } else if (wantsPay && b.payMethod === "arrival") {
    extra += `<p style="color:${MUTE}">${esc(t.arrivalPay)}</p>`;
  }
  if (kind === "trip" || kind === "confirmed" || kind === "paid") {
    extra += `<p style="margin:14px 0 0"><b>${esc(t.address)}:</b> ${esc(d.contact.addressText.replace("\n", ", "))}<br><a href="${ROUTE_URL}" style="color:${RED}">${esc(t.route)} →</a>${
      phone ? `<br><a href="tel:${esc(phone.replace(/\s/g, ""))}" style="color:${RED}">${esc(t.call)}: ${esc(phone)}</a>` : ""
    }</p>`;
  }

  const link = bookingLink(b);
  const first = b.name.trim().split(/\s+/)[0] ?? "";
  const body = `<p style="font-size:18px;margin:0 0 10px">${esc(fill(d.mail.hello, { name: first }))}</p><p style="margin:0">${esc(lead)}</p>${table}${extra}${button(link, d.mail.view)}`;
  const text = [fill(d.mail.hello, { name: first }), lead, ...rows.map(([k, v]) => `${k}: ${v}`), `${d.mail.view}: ${link}`, phone].join("\n\n");
  return { subject, html: frame(lang, body, phone), text };
}

export async function signInMail(lang: Locale, href: string) {
  const d = getDict(lang);
  const st = await getSettings();
  const body = `<p style="margin:0">${esc(d.mail.signin.lead)}</p>${button(href, d.mail.signin.button)}<p style="color:${MUTE};font-size:14px">${esc(d.mail.signin.ignore)}</p>`;
  return { subject: d.mail.signin.subject, html: frame(lang, body, st.phone ?? ""), text: `${d.mail.signin.lead}\n\n${href}\n\n${d.mail.signin.ignore}` };
}

/** Sends one email of a kind for a booking, once: the log row is taken first, so two runs can't both send it. */
export async function mailOnce(b: Booking, kind: MailKind): Promise<void> {
  if (!b.email) return;
  const claimed = await db
    .insert(s.mailLog)
    .values({ bookingId: b.id, kind, sentAt: new Date().toISOString() })
    .onConflictDoNothing()
    .returning({ id: s.mailLog.id });
  if (!claimed.length) return;
  const m = await bookingMail(b, kind);
  const ok = await sendEmail(b.email, m.subject, m.html, m.text);
  if (!ok) await db.delete(s.mailLog).where(eq(s.mailLog.id, claimed[0].id)); // try again on the next round
}

const hourInMoldova = () => Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Europe/Chisinau" }).format(new Date()));

/**
 * One round of automatic emails:
 *  - status: confirmed / paid / refused / cancelled, 3 minutes after the host's last change (an undo sends nothing);
 *  - payment reminder: 7 days before arrival when something is still unpaid;
 *  - trip reminder: 3 days before arrival, with the address, directions and phone.
 * Reminders go out only between 9:00 and 20:00 Moldova time.
 */
export async function mailRound(): Promise<void> {
  const now = Date.now();
  const today = todayInMoldova();
  const settled = new Date(now - 3 * 60_000).toISOString();
  const rows = await db
    .select()
    .from(s.bookings)
    .where(and(ne(s.bookings.email, ""), inArray(s.bookings.status, ["confirmed", "paid", "refused", "cancelled"]), gte(s.bookings.checkOut, today)));
  const sent = new Set(
    (await db.select({ b: s.mailLog.bookingId, k: s.mailLog.kind }).from(s.mailLog)).map((r) => `${r.b}:${r.k}`),
  );
  const daytime = hourInMoldova() >= 9 && hourInMoldova() < 20;

  for (const b of rows) {
    const has = (k: MailKind) => sent.has(`${b.id}:${k}`);
    if (b.statusAt && b.statusAt <= settled && !has(b.status as MailKind)) {
      // "Paid" right after "confirmed": one email is enough, the paid one says everything.
      if (!(b.status === "confirmed" && has("paid"))) await mailOnce(b, b.status as MailKind);
      continue;
    }
    if (!daytime || (b.status !== "confirmed" && b.status !== "paid")) continue;
    const until = nightsBetween(today, b.checkIn);
    const quiet = !b.statusAt || b.statusAt <= new Date(now - 12 * 3_600_000).toISOString(); // not right after a confirmation
    if (until >= 1 && until <= 7 && b.status === "confirmed" && b.payMethod !== "arrival" && b.amountPaid < b.amountDue && quiet && !has("pay"))
      await mailOnce(b, "pay");
    else if (until >= 0 && until <= 3 && quiet && !has("trip")) await mailOnce(b, "trip");
  }
}

/** Starts the rounds once per server: shortly after start, then every 5 minutes. */
export function startMailer() {
  const g = globalThis as unknown as { __mailer?: boolean };
  if (g.__mailer) return;
  g.__mailer = true;
  const run = () => mailRound().catch((e) => console.error("Emailurile automate:", e));
  setTimeout(run, 20_000).unref?.();
  setInterval(run, 5 * 60_000).unref?.();
}
