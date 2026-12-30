import "server-only";
import { createHmac, randomBytes } from "node:crypto";

/** Codes from Google Authenticator (TOTP, RFC 6238): 6 digits, a new one every 30 seconds. */
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function newSecret() {
  const bytes = randomBytes(20);
  let bits = "";
  for (const b of bytes) bits += b.toString(2).padStart(8, "0");
  let out = "";
  for (let i = 0; i + 5 <= bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5), 2)];
  return out;
}

function decode(secret: string) {
  let bits = "";
  for (const ch of secret.replace(/[\s=]/g, "").toUpperCase()) {
    const v = B32.indexOf(ch);
    if (v >= 0) bits += v.toString(2).padStart(5, "0");
  }
  const out = Buffer.alloc(Math.floor(bits.length / 8));
  for (let i = 0; i < out.length; i++) out[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
  return out;
}

function codeAt(secret: string, step: number) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", decode(secret)).update(msg).digest();
  const o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

/** Codes already used, so one seen over a shoulder cannot be used again. */
const used = new Map<string, number>();

/** True for the current code, or the one just before or after (a phone clock a little off). */
export function checkCode(secret: string, code: string) {
  const c = code.replace(/\D/g, "");
  if (c.length !== 6 || !secret) return false;
  const now = Math.floor(Date.now() / 30_000);
  for (const step of [now - 1, now, now + 1]) {
    if (codeAt(secret, step) === c) {
      const who = createHmac("sha256", secret).update("used").digest("hex");
      if ((used.get(who) ?? -1) >= step) return false;
      used.set(who, step);
      return true;
    }
  }
  return false;
}

export const otpauthUrl = (secret: string, account: string) =>
  `otpauth://totp/${encodeURIComponent(`Naslavcea:${account}`)}?secret=${secret}&issuer=Naslavcea&digits=6&period=30`;
