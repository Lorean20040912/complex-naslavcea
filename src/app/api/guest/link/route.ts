import type { NextRequest } from "next/server";
import { z } from "zod";
import { createSignInLink, mayAskLink, normEmail, siteUrl } from "@/lib/guest";
import { sendEmail, signInMail } from "@/lib/mail";
import { go, langOf } from "@/lib/go";

/** "Send me the link": a plain form, so it works on any phone, even without JavaScript. */
export async function POST(req: NextRequest) {
  const form = await req.formData().catch(() => null);
  const lang = langOf(form?.get("lang"));
  const back = `/${lang}/rezervari`;
  const parsed = z.email().max(200).safeParse(String(form?.get("email") ?? "").trim());
  if (!parsed.success) return go(`${back}?m=email`);
  const email = normEmail(parsed.data);
  const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "?";
  if (!mayAskLink(email, ip)) return go(`${back}?m=many`);

  const token = await createSignInLink(email);
  const href = `${siteUrl(req.nextUrl.origin)}/api/guest/enter?t=${token}&l=${lang}`;
  const m = await signInMail(lang, href);
  await sendEmail(email, m.subject, m.html, m.text);
  // The address is shown back from a short cookie, never from the page address.
  return go(`${back}?m=sent`, {
    cookies: [`bds_sent=${encodeURIComponent(email)}; Path=/; Max-Age=600; SameSite=Lax; HttpOnly`],
  });
}
