/**
 * Guests' personal details (name, phone, email, message) are stored encrypted with AES-256-GCM.
 * A copy of the database, or of a backup, shows nothing readable without the key file,
 * which is kept apart from the database and never copied with the backups.
 *
 * Email uses an IV derived from the address itself, so "find the bookings of this email" still works;
 * the other fields get a fresh random IV each time.
 */
import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { customType } from "drizzle-orm/sqlite-core";

const PREFIX = "enc1:";

/** Where the key lives: DATA_KEY (base64) or a file next to the database, outside the backup folder. */
export function keyFile() {
  if (process.env.DATA_KEY_FILE) return resolve(process.env.DATA_KEY_FILE);
  const url = process.env.DATABASE_URL ?? "file:data/site.db";
  return join(dirname(resolve(url.slice("file:".length))), "cheie-date.key");
}

let cached: Buffer | null = null;
/** The 32-byte key. Made once, the first time, unless the database already holds encrypted data. */
export function dataKey(create = false): Buffer {
  if (cached) return cached;
  if (process.env.DATA_KEY) {
    const k = Buffer.from(process.env.DATA_KEY, "base64");
    if (k.length !== 32) throw new Error("DATA_KEY trebuie să aibă 32 de octeți, în base64.");
    return (cached = k);
  }
  const f = keyFile();
  if (existsSync(/*turbopackIgnore: true*/ f)) {
    const k = Buffer.from(readFileSync(/*turbopackIgnore: true*/ f, "utf8").trim(), "base64");
    if (k.length !== 32) throw new Error(`Cheia din ${f} nu e bună.`);
    return (cached = k);
  }
  if (!create) throw new Error(`Lipsește cheia datelor (${f}). Puneți la loc fișierul păstrat, altfel datele oaspeților nu se pot citi.`);
  mkdirSync(dirname(f), { recursive: true });
  const k = randomBytes(32);
  writeFileSync(f, k.toString("base64") + "\n", { mode: 0o600, flag: "wx" });
  return (cached = k);
}

const sub = (label: string) => createHmac("sha256", dataKey()).update(label).digest();

export function seal(plain: string, fixed = false): string {
  if (plain === "") return plain;
  const iv = fixed ? createHmac("sha256", sub("iv")).update(plain).digest().subarray(0, 12) : randomBytes(12);
  const c = createCipheriv("aes-256-gcm", sub("enc"), iv);
  const body = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return PREFIX + Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
}

export function open(stored: string): string {
  if (!stored?.startsWith(PREFIX)) return stored; // written before encryption, or empty
  try {
    const raw = Buffer.from(stored.slice(PREFIX.length), "base64");
    const d = createDecipheriv("aes-256-gcm", sub("enc"), raw.subarray(0, 12));
    d.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8");
  } catch {
    return stored; // not ours (someone typed the prefix), shown as typed
  }
}

/** A text column stored encrypted. `email: true` also trims and lowercases, and keeps lookups possible. */
export const secret = (name: string, opt: { email?: boolean } = {}) =>
  customType<{ data: string; driverData: string }>({
    dataType: () => "text",
    toDriver: (v) => (opt.email ? seal(v.trim().toLowerCase(), true) : seal(v)),
    fromDriver: (v) => open(v),
  })(name);
