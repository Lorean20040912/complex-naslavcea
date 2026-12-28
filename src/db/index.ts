import "server-only";
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

const url = process.env.DATABASE_URL ?? "file:data/site.db";

// timeout: when a guest books while the host closes days, the second write waits (up to 8 s) instead of failing.
const globalForDb = globalThis as unknown as { client?: ReturnType<typeof createClient>; backups?: boolean };
const client = globalForDb.client ?? createClient({ url, timeout: 8000 });
globalForDb.client = client;

export const db = drizzle(client, { schema });
export { schema };

/** A copy of the database once a day, the last 30 kept, in a "copii" folder next to it. */
async function backup() {
  const file = resolve(url.slice("file:".length));
  const dir = join(dirname(file), "copii");
  const name = `site-${new Date().toISOString().slice(0, 10)}.db`;
  try {
    mkdirSync(dir, { recursive: true });
    const have = readdirSync(dir).filter((f) => /^site-\d{4}-\d{2}-\d{2}\.db$/.test(f)).sort();
    if (!have.includes(name)) {
      await client.execute({ sql: "VACUUM INTO ?", args: [join(dir, name)] });
      have.push(name);
    }
    for (const old of have.slice(0, Math.max(0, have.length - 30))) rmSync(join(dir, old), { force: true });
  } catch (e) {
    console.error("Copia bazei de date nu a reușit:", e);
  }
}

if (!globalForDb.backups && url.startsWith("file:") && process.env.NEXT_PHASE !== "phase-production-build") {
  globalForDb.backups = true;
  // WAL: visitors can read the calendar while a change is being saved.
  client.execute("PRAGMA journal_mode=WAL").catch(() => {});
  setTimeout(backup, 10_000).unref?.();
  setInterval(backup, 6 * 60 * 60 * 1000).unref?.();
}
