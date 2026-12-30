import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt, lt } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { verifyPassword } from "./password";
import { checkCode } from "./totp";

const COOKIE = "bds_admin";
const DAYS = 30;
const sha = (t: string) => createHash("sha256").update(t).digest("hex");

/** Failed logins per username, to slow down password guessing. Kept in memory: one server process. */
const failures = new Map<string, { n: number; until: number }>();

export async function login(username: string, password: string, code = ""): Promise<"ok" | "wrong" | "locked" | "code" | "badcode"> {
  const key = username.toLowerCase();
  const f = failures.get(key);
  if (f && f.until > Date.now()) return "locked";
  const [admin] = await db.select().from(s.admins).where(eq(s.admins.username, key));
  if (!admin || !verifyPassword(password, admin.passwordHash)) {
    const n = (f?.n ?? 0) + 1;
    failures.set(key, { n, until: n >= 5 ? Date.now() + 10 * 60_000 : 0 });
    return "wrong";
  }
  if (admin.totpSecret) {
    if (!code.trim()) return "code";
    if (!checkCode(admin.totpSecret, code)) {
      const n = (f?.n ?? 0) + 1;
      failures.set(key, { n, until: n >= 5 ? Date.now() + 10 * 60_000 : 0 });
      return "badcode";
    }
  }
  failures.delete(key);
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + DAYS * 86_400_000);
  await db.delete(s.sessions).where(lt(s.sessions.expiresAt, new Date().toISOString()));
  await db.insert(s.sessions).values({ tokenHash: sha(token), adminId: admin.id, expiresAt: expires.toISOString() });
  (await cookies()).set({
    name: COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  });
  return "ok";
}

export async function logout() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.delete(s.sessions).where(eq(s.sessions.tokenHash, sha(token)));
  jar.delete(COOKIE);
}

export async function currentAdmin() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [row] = await db
    .select({ id: s.admins.id, displayName: s.admins.displayName, username: s.admins.username })
    .from(s.sessions)
    .innerJoin(s.admins, eq(s.admins.id, s.sessions.adminId))
    .where(and(eq(s.sessions.tokenHash, sha(token)), gt(s.sessions.expiresAt, new Date().toISOString())));
  return row ?? null;
}

/** For pages and server actions: sends to the login page when nobody is signed in. */
export async function requireAdmin() {
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/intrare");
  return admin;
}
