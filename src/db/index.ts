import "server-only";
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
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

/** Where the daily copies go: a "copii" folder next to the database, plus any folders in BACKUP_DIR (";"-separated), e.g. a Google Drive folder. */
export function backupDirs(): string[] {
  const file = resolve(url.slice("file:".length));
  const extra = (process.env.BACKUP_DIR ?? "")
    .split(";")
    .map((x) => x.trim())
    .filter(Boolean);
  return [join(dirname(file), "copii"), ...extra];
}
const DAY_FILE = /^site-\d{4}-\d{2}-\d{2}\.db$/;

/** The newest copy and how many are kept, for the panel. */
export function backupStatus(): { last: string; count: number; dirs: string[] } {
  const dirs = backupDirs();
  let have: string[] = [];
  try {
    have = readdirSync(dirs[0]).filter((f) => DAY_FILE.test(f)).sort();
  } catch {}
  return { last: have.at(-1)?.slice(5, 15) ?? "", count: have.length, dirs };
}

/** A copy of the database once a day (the last 30 kept) and of the uploaded photos, in every backup folder. */
async function backup() {
  const name = `site-${new Date().toISOString().slice(0, 10)}.db`;
  const [main, ...extra] = backupDirs();
  try {
    mkdirSync(main, { recursive: true });
    const have = readdirSync(main).filter((f) => DAY_FILE.test(f)).sort();
    if (!have.includes(name)) {
      await client.execute({ sql: "VACUUM INTO ?", args: [join(main, name)] });
      have.push(name);
    }
    for (const old of have.slice(0, Math.max(0, have.length - 30))) rmSync(join(main, old), { force: true });
    const uploads = process.env.UPLOAD_DIR ?? join(process.cwd(), "data", "uploads");
    for (const dir of [main, ...extra]) {
      try {
        mkdirSync(dir, { recursive: true });
        if (dir !== main) {
          copyFileSync(join(main, name), join(dir, name));
          const there = readdirSync(dir).filter((f) => DAY_FILE.test(f)).sort();
          for (const old of there.slice(0, Math.max(0, there.length - 30))) rmSync(join(dir, old), { force: true });
        }
        // Photos only ever get added or removed, so a plain mirror is enough.
        if (existsSync(/*turbopackIgnore: true*/ uploads)) cpSync(/*turbopackIgnore: true*/ uploads, join(dir, "poze"), { recursive: true, force: false });
      } catch (e) {
        console.error(`Copia în ${dir} nu a reușit:`, e);
      }
    }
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
