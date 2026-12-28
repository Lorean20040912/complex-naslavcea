import type { NextRequest } from "next/server";
import { openSignInLink, startGuestSession } from "@/lib/guest";
import { go, langOf } from "@/lib/go";

/** The button in the sign-in email lands here. */
export async function GET(req: NextRequest) {
  const lang = langOf(req.nextUrl.searchParams.get("l"));
  const email = await openSignInLink(req.nextUrl.searchParams.get("t") ?? "");
  if (!email) return go(`/${lang}/rezervari?m=bad`);
  await startGuestSession(email, "", "email");
  return go(`/${lang}/rezervari`);
}
