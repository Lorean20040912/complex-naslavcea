import type { NextRequest } from "next/server";
import { endGuestSession } from "@/lib/guest";
import { go, langOf } from "@/lib/go";

export async function POST(req: NextRequest) {
  const form = await req.formData().catch(() => null);
  await endGuestSession();
  return go(`/${langOf(form?.get("lang"))}/rezervari`);
}
