import { NextResponse, type NextRequest } from "next/server";
import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { eq, max } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { currentAdmin } from "@/lib/auth";
import { loadParts } from "@/lib/admin";
import { currentRevs, touch } from "@/lib/rev";
import { UPLOAD_DIR } from "@/lib/uploads";

const MAX_BYTES = 25 * 1024 * 1024;

/** POST multipart: unitId, photo. Saves a resized WebP copy and adds it at the end of the unit's photos. */
export async function POST(req: NextRequest) {
  if (!(await currentAdmin())) return NextResponse.json({ error: "Ați fost deconectat. Intrați din nou." }, { status: 401 });
  const form = await req.formData().catch(() => null);
  const unitId = Number(form?.get("unitId"));
  const file = form?.get("photo");
  if (!form || !Number.isInteger(unitId) || !(file instanceof File)) return NextResponse.json({ error: "Alegeți o poză." }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "Poza e prea mare." }, { status: 413 });
  const [unit] = await db.select({ id: s.units.id, name: s.units.name }).from(s.units).where(eq(s.units.id, unitId));
  if (!unit) return NextResponse.json({ error: "Nu există." }, { status: 404 });

  let webp: Buffer;
  try {
    webp = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 60_000_000 })
      .rotate() // follow the phone's orientation
      .resize({ width: 1800, height: 1800, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
  } catch {
    return NextResponse.json({ error: "Fișierul nu e o poză pe care o putem deschide." }, { status: 400 });
  }

  const name = `${randomBytes(12).toString("hex")}.webp`;
  await mkdir(UPLOAD_DIR, { recursive: true });
  await writeFile(path.join(UPLOAD_DIR, name), webp);
  const [{ top }] = await db.select({ top: max(s.photos.sort) }).from(s.photos).where(eq(s.photos.unitId, unitId));
  const [row] = await db
    .insert(s.photos)
    .values({ unitId, src: `/media/${name}`, alt: unit.name, sort: (top ?? 0) + 1 })
    .returning();
  touch("catalog");
  const revs = currentRevs();
  return NextResponse.json({ data: await loadParts(["catalog"]), revs, undo: { t: "photoDelete", id: row.id } });
}
