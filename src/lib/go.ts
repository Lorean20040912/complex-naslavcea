import "server-only";
import { hasLocale, type Locale } from "./i18n";

/** A redirect to a path on this site. A relative address works the same behind the tunnel or a proxy. */
export function go(path: string, init?: { cookies?: string[] }): Response {
  const h = new Headers({ location: path, "cache-control": "no-store" });
  for (const c of init?.cookies ?? []) h.append("set-cookie", c);
  return new Response(null, { status: 303, headers: h });
}

export const langOf = (v: unknown): Locale => (typeof v === "string" && hasLocale(v) ? v : "ro");
