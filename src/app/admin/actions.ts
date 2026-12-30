"use server";

import { redirect } from "next/navigation";
import { eq, inArray } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { currentAdmin, login, logout, requireAdmin } from "@/lib/auth";
import { Op, OpError, applyOp, loadParts, partsOf, type AdminData } from "@/lib/admin";
import { changedSince, currentRevs, touch, type Revs } from "@/lib/rev";
import { todayInMoldova } from "@/lib/dates";
import { hashPassword, verifyPassword } from "@/lib/password";
import { checkCode, newSecret, otpauthUrl } from "@/lib/totp";
import QRCode from "qrcode";
import { tgDisconnect, tgFindChats, tgRemoveChat, tgSetToken, tgStatus, tgTest, type TgStatus } from "@/lib/telegram";

export type LoginState = { error?: string; needCode?: boolean } | null;

export async function loginAction(_: LoginState, form: FormData): Promise<LoginState> {
  const r = await login(String(form.get("username") ?? "").trim(), String(form.get("password") ?? ""), String(form.get("code") ?? ""));
  if (r === "locked") return { error: "Prea multe încercări. Așteptați 10 minute." };
  if (r === "wrong") return { error: "Numele sau parola nu se potrivesc." };
  if (r === "code") return { needCode: true };
  if (r === "badcode") return { needCode: true, error: "Codul nu se potrivește. Scrieți codul care se vede acum în Google Authenticator." };
  redirect(form.get("v") === "rez" ? "/admin?v=rez" : "/admin");
}

export async function logoutAction() {
  await logout();
  redirect("/admin/intrare");
}

export type Patch = Partial<AdminData>;
export type OpResult = { ok: true; data: Patch; revs: Revs; undo: Op } | { ok: false; error: string };

/** Applies one change. Sends back only the parts that changed: this one, plus anything changed meanwhile from another device. */
export async function runOp(raw: unknown, known?: Revs): Promise<OpResult> {
  if (!(await currentAdmin())) return { ok: false, error: "Ați fost deconectat. Intrați din nou." };
  const parsed = Op.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Ceva nu a mers. Reîncercați." };
  try {
    const undo = await applyOp(parsed.data);
    const mine = partsOf(parsed.data);
    touch(...mine);
    const parts = [...new Set([...mine, ...changedSince(known)])];
    const revs = currentRevs();
    return { ok: true, data: await loadParts(parts), revs, undo };
  } catch (e) {
    if (e instanceof OpError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "Ceva nu a mers. Reîncercați." };
  }
}

export async function markSeen(ids: number[]) {
  await requireAdmin();
  if (!ids.length) return;
  await db.update(s.bookings).set({ seen: true }).where(inArray(s.bookings.id, ids.slice(0, 500)));
  touch("bookings");
}

/**
 * The panel asks every few seconds: "I have these versions, what changed?".
 * Nothing changed → a few bytes back. Otherwise only the changed parts.
 */
export async function sync(known?: Revs): Promise<{ revs: Revs; data: Patch } | null> {
  if (!(await currentAdmin())) return null;
  const parts = changedSince(known);
  const revs = currentRevs();
  return { revs, data: parts.length ? await loadParts(parts) : { today: todayInMoldova() } };
}

export async function changePassword(oldPw: string, newPw: string): Promise<string | null> {
  const me = await requireAdmin();
  if (newPw.length < 8) return "Parola nouă trebuie să aibă cel puțin 8 semne.";
  const [a] = await db.select().from(s.admins).where(eq(s.admins.id, me.id));
  if (!verifyPassword(oldPw, a.passwordHash)) return "Parola veche nu se potrivește.";
  await db.update(s.admins).set({ passwordHash: hashPassword(newPw) }).where(eq(s.admins.id, me.id));
  return null;
}

// ---- Sign-in in two steps: password + the code from Google Authenticator ----

/** Keys shown on screen but not yet confirmed with a code, per admin. */
const pendingTotp = new Map<number, string>();

export async function totpStatus(): Promise<boolean> {
  const me = await requireAdmin();
  const [a] = await db.select({ t: s.admins.totpSecret }).from(s.admins).where(eq(s.admins.id, me.id));
  return !!a?.t;
}

/** A new key, as a QR image to scan with the phone and as text to type in by hand. */
export async function totpBegin(): Promise<{ qr: string; secret: string }> {
  const me = await requireAdmin();
  const secret = newSecret();
  pendingTotp.set(me.id, secret);
  const qr = await QRCode.toDataURL(otpauthUrl(secret, me.username), { margin: 1, width: 260 });
  return { qr, secret: secret.replace(/(.{4})/g, "$1 ").trim() };
}

export async function totpConfirm(code: string): Promise<string | null> {
  const me = await requireAdmin();
  const secret = pendingTotp.get(me.id);
  if (!secret) return "Apăsați din nou „Pornesc intrarea în 2 pași”.";
  if (!checkCode(secret, code)) return "Codul nu se potrivește. Scrieți cele 6 cifre care se văd acum în aplicație.";
  await db.update(s.admins).set({ totpSecret: secret }).where(eq(s.admins.id, me.id));
  pendingTotp.delete(me.id);
  return null;
}

export async function totpOff(password: string): Promise<string | null> {
  const me = await requireAdmin();
  const [a] = await db.select().from(s.admins).where(eq(s.admins.id, me.id));
  if (!verifyPassword(password, a.passwordHash)) return "Parola nu se potrivește.";
  await db.update(s.admins).set({ totpSecret: "" }).where(eq(s.admins.id, me.id));
  return null;
}

// ---- Telegram: messages about new bookings, connected by the host herself ----

export type TgResult = { ok: true; status: TgStatus; msg?: string } | { ok: false; error: string };

export async function telegramStatus(): Promise<TgStatus> {
  await requireAdmin();
  return tgStatus();
}

export async function telegramToken(token: string): Promise<TgResult> {
  await requireAdmin();
  const r = await tgSetToken(String(token).slice(0, 200));
  return r.ok ? { ok: true, status: r.status, msg: `Botul @${r.status.bot} e legat. Acum faceți pasul 2.` } : r;
}

export async function telegramFind(): Promise<TgResult> {
  await requireAdmin();
  const r = await tgFindChats();
  if (!r.ok) return r;
  if (!r.added.length)
    return r.status.chats.length
      ? { ok: true, status: r.status, msg: "Nu a apăsat nimeni nou „Start”. Cei de mai jos primesc deja mesajele." }
      : { ok: false, error: "Încă nu văd pe nimeni. Deschideți botul, apăsați „Start” (sau scrieți-i /start), apoi apăsați din nou aici." };
  return { ok: true, status: r.status, msg: `Gata! ${r.added.map((c) => c.name).join(", ")} va primi mesajele. Uitați-vă în Telegram.` };
}

/** The Telegram page asks every few seconds: whoever pressed "Start" meanwhile is added on its own. */
export async function telegramPoll(): Promise<{ status: TgStatus; added: string[] } | null> {
  if (!(await currentAdmin())) return null;
  const r = await tgFindChats();
  return r.ok ? { status: r.status, added: r.added.map((c) => c.name) } : null;
}

export async function telegramTest(): Promise<TgResult> {
  await requireAdmin();
  const n = await tgTest();
  return n ? { ok: true, status: await tgStatus(), msg: "Mesajul de probă a plecat. Uitați-vă în Telegram." } : { ok: false, error: "Mesajul nu a plecat. Verificați pașii 1 și 2." };
}

export async function telegramRemove(id: number): Promise<TgResult> {
  await requireAdmin();
  return { ok: true, status: await tgRemoveChat(Number(id)), msg: "Nu mai primește mesaje." };
}

export async function telegramDisconnect(): Promise<TgResult> {
  await requireAdmin();
  return { ok: true, status: await tgDisconnect(), msg: "Telegram a fost deconectat." };
}
