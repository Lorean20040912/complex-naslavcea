import { NextResponse, type NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { busyNights } from "@/lib/data";
import { addDays, todayInMoldova } from "@/lib/dates";

/** GET /api/busy?unit=casa-mare → nights that cannot be booked, for the next ~13 months. */
export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get("unit") ?? "";
  const [unit] = await db
    .select({ id: s.units.id, stock: s.units.stock })
    .from(s.units)
    .where(and(eq(s.units.slug, slug), eq(s.units.active, true)));
  if (!unit) return NextResponse.json({ error: "unit" }, { status: 404 });
  const from = todayInMoldova();
  const busy = await busyNights(unit.id, unit.stock, from, addDays(from, 400));
  return NextResponse.json({ from, busy }, { headers: { "cache-control": "no-store" } });
}
