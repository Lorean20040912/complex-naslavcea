import ro, { type Dict } from "./dict/ro";
import ru from "./dict/ru";
import en from "./dict/en";

export const locales = ["ro", "ru", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "ro";

const dicts: Record<Locale, Dict> = { ro, ru, en };

export const hasLocale = (l: string): l is Locale => (locales as readonly string[]).includes(l);
export const getDict = (l: Locale): Dict => dicts[l];
export type { Dict };

/** Replaces {name} placeholders. */
export function fill(s: string, vars: Record<string, string | number>): string {
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
}

const numLocale: Record<Locale, string> = { ro: "ro-RO", ru: "ru-RU", en: "en-GB" };
export function lei(n: number, l: Locale): string {
  return `${Math.round(n).toLocaleString(numLocale[l])} ${l === "ru" ? "лей" : "lei"}`;
}
