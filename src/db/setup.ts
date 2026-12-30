/**
 * Brings the database up to date: creates the folder, applies the migrations in ./drizzle,
 * fills an empty database with the starting data and brings the catalog up to date. Safe to run at every start.
 */
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { mkdirSync } from "node:fs";
import path from "node:path";
import * as s from "./schema";
import { dataKey, seal } from "./secret";
import { seedIfEmpty, upgradeCatalog, upgradePrices, upgradePrices2, upgradeRooms3, upgradeFoisor, upgradeBath, upgradeCampPhotos, upgradeDeposit, upgradeNoCart, upgradeSummerOnly } from "./seed-data";

/**
 * Encrypts the guests' details written before encryption existed (once), and makes the key the first time.
 * Once the database holds encrypted data, a missing key stops the start instead of making a new one.
 */
async function encryptPersonalData(client: ReturnType<typeof createClient>) {
  const done = await client.execute("SELECT value FROM settings WHERE key = 'encrypted'");
  if (done.rows.length) {
    dataKey(false);
    return;
  }
  dataKey(true);
  const plan: [string, string, string[]][] = [
    ["bookings", "id", ["name", "phone", "email", "message"]],
    ["guest_sessions", "token_hash", ["email", "name"]],
    ["guest_links", "token_hash", ["email"]],
  ];
  const tx = await client.transaction("write");
  try {
    for (const [table, id, cols] of plan) {
      const rows = await tx.execute(`SELECT ${id} AS id, ${cols.join(", ")} FROM ${table}`);
      for (const r of rows.rows) {
        const vals = cols.map((c) => {
          const v = String(r[c] ?? "");
          return c === "email" ? seal(v.trim().toLowerCase(), true) : seal(v);
        });
        await tx.execute({ sql: `UPDATE ${table} SET ${cols.map((c) => `${c} = ?`).join(", ")} WHERE ${id} = ?`, args: [...vals, r.id as string] });
      }
    }
    await tx.execute("INSERT INTO settings (key, value) VALUES ('encrypted', '1')");
    await tx.commit();
  } finally {
    tx.close();
  }
}

export async function setupDatabase() {
  const url = process.env.DATABASE_URL ?? "file:data/site.db";
  if (url.startsWith("file:")) mkdirSync(path.dirname(url.slice(5)), { recursive: true });
  const client = createClient({ url });
  try {
    const db = drizzle(client, { schema: s });
    await migrate(db, { migrationsFolder: process.env.MIGRATIONS_DIR ?? path.join(process.cwd(), "drizzle") });
    await seedIfEmpty(db);
    await upgradeCatalog(db);
    await upgradePrices(db);
    await upgradePrices2(db);
    await upgradeRooms3(db);
    await upgradeFoisor(db);
    await upgradeBath(db);
    await upgradeCampPhotos(db);
    await upgradeDeposit(db);
    await upgradeNoCart(db);
    await upgradeSummerOnly(db);
    // Bookings made before personal links existed get their secret key now.
    await client.execute("UPDATE bookings SET access_key = lower(hex(randomblob(16))) WHERE access_key = ''");
    await client.execute("UPDATE bookings SET email = lower(trim(email)) WHERE email <> lower(trim(email)) AND email NOT LIKE 'enc1:%'");
    await encryptPersonalData(client);
  } finally {
    client.close();
  }
}
