"use server";

import { redirect } from "next/navigation";
import { eq, inArray } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { currentAdmin, login, logout, requireAdmin } from "@/lib/auth";
import { Op, OpError, applyOp, loadParts, partsOf, type AdminData } from "@/lib/admin";
import { changedSince, currentRevs, touch, type Revs } from "@/lib/rev";
import { todayInMoldova } from "@/lib/dates";
import { hashPassword, verifyPassword } from "@/lib/password";

export async function loginAction(_: string | null, form: FormData): Promise<string | null> {
  const r = await login(String(form.get("username") ?? "").trim(), String(form.get("password") ?? ""));
  if (r === "locked") return "Prea multe încercări. Așteptați 10 minute.";
  if (r === "wrong") return "Numele sau parola nu se potrivesc.";
  redirect("/admin");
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
