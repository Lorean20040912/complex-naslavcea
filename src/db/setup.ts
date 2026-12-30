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
import { seedIfEmpty, upgradeCatalog, upgradePrices, upgradePrices2, upgradeRooms3, upgradeFoisor, upgradeBath, upgradeCampPhotos, upgradeDeposit, upgradeNoCart, upgradeSummerOnly } from "./seed-data";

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
    await client.execute("UPDATE bookings SET email = lower(trim(email)) WHERE email <> lower(trim(email))");
  } finally {
    client.close();
  }
}
