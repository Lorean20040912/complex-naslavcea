import type { NextRequest } from "next/server";
import { siteUrl, startGuestSession } from "@/lib/guest";
import { go, langOf } from "@/lib/go";

type Who = { email: string; name: string } | null;

async function google(code: string, redirectUri: string): Promise<Who> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  if (!res.ok) return null;
  const { id_token } = (await res.json()) as { id_token?: string };
  if (!id_token) return null;
  // The token comes straight from Google over HTTPS, so its contents can be read without a separate signature check.
  const c = JSON.parse(Buffer.from(id_token.split(".")[1] ?? "", "base64url").toString("utf8")) as {
    aud?: string; iss?: string; exp?: number; email?: string; email_verified?: boolean; name?: string;
  };
  const issOk = c.iss === "https://accounts.google.com" || c.iss === "accounts.google.com";
  if (!issOk || c.aud !== process.env.GOOGLE_CLIENT_ID || !c.exp || c.exp * 1000 < Date.now() || !c.email || !c.email_verified) return null;
  return { email: c.email, name: c.name ?? "" };
}

async function facebook(code: string, redirectUri: string): Promise<Who> {
  const t = new URL("https://graph.facebook.com/v19.0/oauth/access_token");
  t.searchParams.set("client_id", process.env.FACEBOOK_APP_ID!);
  t.searchParams.set("client_secret", process.env.FACEBOOK_APP_SECRET!);
  t.searchParams.set("redirect_uri", redirectUri);
  t.searchParams.set("code", code);
  const res = await fetch(t);
  if (!res.ok) return null;
  const { access_token } = (await res.json()) as { access_token?: string };
  if (!access_token) return null;
  const me = await fetch(`https://graph.facebook.com/me?fields=name,email&access_token=${encodeURIComponent(access_token)}`);
  if (!me.ok) return null;
  const j = (await me.json()) as { email?: string; name?: string };
  return j.email ? { email: j.email, name: j.name ?? "" } : null; // a Facebook account without an email can't see bookings
}

export async function GET(req: NextRequest, ctx: RouteContext<"/api/guest/[provider]/callback">) {
  const { provider } = await ctx.params;
  const [state, langRaw] = (req.cookies.get("bds_oauth")?.value ?? "").split(".");
  const lang = langOf(langRaw);
  const clear = "bds_oauth=; Path=/api/guest; Max-Age=0";
  const code = req.nextUrl.searchParams.get("code");
  if (!state || state !== req.nextUrl.searchParams.get("state") || !code) return go(`/${lang}/rezervari?m=fail`, { cookies: [clear] });
  const redirectUri = `${siteUrl(req.nextUrl.origin)}/api/guest/${provider}/callback`;
  let who: Who = null;
  try {
    who = provider === "google" ? await google(code, redirectUri) : provider === "facebook" ? await facebook(code, redirectUri) : null;
  } catch (e) {
    console.error("Intrarea cu " + provider + " nu a reușit:", e);
  }
  if (!who) return go(`/${lang}/rezervari?m=fail`, { cookies: [clear] });
  await startGuestSession(who.email, who.name, provider as "google" | "facebook");
  return go(`/${lang}/rezervari`, { cookies: [clear] });
}
