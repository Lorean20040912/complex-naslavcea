import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { and, eq, gt, lt } from "drizzle-orm";
import { db, schema as s } from "@/db";

/**
 * Guests' "My bookings". There is no password: a guest is the owner of an email address,
 * proven by Google, by Facebook, or by opening a one-time link sent to that address.
 */

const COOKIE = "bds_guest";
const DAYS = 90;
const LINK_MINUTES = 30;
export const sha = (t: string) => createHash("sha256").update(t).digest("hex");
export const normEmail = (e: string) => e.trim().toLowerCase();

export type Guest = { email: string; name: string; provider: "email" | "google" | "facebook" };
export type Provider = "google" | "facebook";

/** Which sign-in buttons can be shown: each needs its keys from Google / Facebook. */
export function providers(): Record<Provider, boolean> {
  return {
    google: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    facebook: !!(process.env.FACEBOOK_APP_ID && process.env.FACEBOOK_APP_SECRET),
  };
}

/** The public address of the site, for links in emails and for Google / Facebook. */
export function siteUrl(fallback?: string): string {
  const dev = process.env.NODE_ENV !== "production" ? fallback : undefined;
  return (process.env.SITE_URL ?? dev ?? "https://visit-naslavcea.md").replace(/\/$/, "");
}

export async function startGuestSession(email: string, name: string, provider: Guest["provider"]) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + DAYS * 86_400_000);
  await db.delete(s.guestSessions).where(lt(s.guestSessions.expiresAt, new Date().toISOString()));
  await db.insert(s.guestSessions).values({ tokenHash: sha(token), email: normEmail(email), name: name.slice(0, 120), provider, expiresAt: expires.toISOString() });
  (await cookies()).set({ name: COOKIE, value: token, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", expires });
}

export async function currentGuest(): Promise<Guest | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [row] = await db
    .select({ email: s.guestSessions.email, name: s.guestSessions.name, provider: s.guestSessions.provider })
    .from(s.guestSessions)
    .where(and(eq(s.guestSessions.tokenHash, sha(token)), gt(s.guestSessions.expiresAt, new Date().toISOString())));
  return row ?? null;
}

export async function endGuestSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.delete(s.guestSessions).where(eq(s.guestSessions.tokenHash, sha(token)));
  jar.delete(COOKIE);
}

/** At most 3 links per address and 20 per visitor every 15 minutes: nobody can flood an inbox. */
const asked = new Map<string, number[]>();
export function mayAskLink(email: string, ip: string): boolean {
  const now = Date.now();
  const ok = (k: string, max: number) => {
    const list = (asked.get(k) ?? []).filter((t) => now - t < 15 * 60_000);
    if (list.length >= max) return false;
    list.push(now);
    asked.set(k, list);
    return true;
  };
  return ok("e:" + normEmail(email), 3) && ok("i:" + ip, 20);
}

export async function createSignInLink(email: string): Promise<string> {
  const token = randomBytes(24).toString("base64url");
  await db.delete(s.guestLinks).where(lt(s.guestLinks.expiresAt, new Date().toISOString()));
  await db.insert(s.guestLinks).values({
    tokenHash: sha(token),
    email: normEmail(email),
    expiresAt: new Date(Date.now() + LINK_MINUTES * 60_000).toISOString(),
  });
  return token;
}

/**
 * Opens a sign-in link; returns the address it was sent to. The link keeps working for its 30 minutes:
 * some mail services open links by themselves to check them, which must not use it up.
 */
export async function openSignInLink(token: string): Promise<string | null> {
  const [row] = await db.select().from(s.guestLinks).where(eq(s.guestLinks.tokenHash, sha(token)));
  if (!row || row.expiresAt < new Date().toISOString()) return null;
  return row.email;
}

/** Compares the key from a personal booking link without leaking timing. */
export function keyMatches(given: string | undefined | null, real: string): boolean {
  if (!given || !real || given.length !== real.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(real));
}
