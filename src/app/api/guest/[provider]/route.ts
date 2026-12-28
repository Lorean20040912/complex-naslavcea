import { randomBytes } from "node:crypto";
import type { NextRequest } from "next/server";
import { providers, siteUrl, type Provider } from "@/lib/guest";
import { go, langOf } from "@/lib/go";

/** "Continue with Google / Facebook": off to their page, with a one-time state to check on the way back. */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/guest/[provider]">) {
  const { provider } = await ctx.params;
  const lang = langOf(req.nextUrl.searchParams.get("l"));
  if ((provider !== "google" && provider !== "facebook") || !providers()[provider as Provider]) return go(`/${lang}/rezervari?m=fail`);
  const state = randomBytes(16).toString("base64url");
  const redirectUri = `${siteUrl(req.nextUrl.origin)}/api/guest/${provider}/callback`;
  const url =
    provider === "google"
      ? new URL("https://accounts.google.com/o/oauth2/v2/auth")
      : new URL("https://www.facebook.com/v19.0/dialog/oauth");
  const p = url.searchParams;
  p.set("client_id", (provider === "google" ? process.env.GOOGLE_CLIENT_ID : process.env.FACEBOOK_APP_ID)!);
  p.set("redirect_uri", redirectUri);
  p.set("response_type", "code");
  p.set("state", state);
  p.set("scope", provider === "google" ? "openid email profile" : "email public_profile");
  if (provider === "google") p.set("prompt", "select_account");
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return go(url.toString(), { cookies: [`bds_oauth=${state}.${lang}; Path=/api/guest; Max-Age=600; SameSite=Lax; HttpOnly${secure}`] });
}
