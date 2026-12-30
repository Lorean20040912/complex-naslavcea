"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Dict, Locale } from "@/lib/i18n";
import { BookButton } from "./BookButton";

export type MenuItem = { href: string; label: string; sub?: { href: string; label: string }[] };

/**
 * Like complexcostesti.md. The bar is clear over the big photo (white letters) and after a little
 * scrolling it softly turns into a light bar; pointing at "Cazare" or "Servicii" opens a small list under it.
 * A phone gets the same bar with the logo and the olive menu square; the change from clear to light is a soft
 * fade, never a jump. There the menu covers the screen and the lists open with a tap on the arrow.
 */
export function Nav({
  lang,
  d,
  home = true,
  path,
  book = home,
  property,
  over = true,
  menu,
}: {
  lang: Locale;
  d: Dict;
  home?: boolean;
  path?: string;
  book?: boolean;
  property?: string;
  over?: boolean;
  menu: MenuItem[];
}) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [unfold, setUnfold] = useState<string | null>(null);
  const trips = `/${lang}/rezervari`;
  const here = path ?? (home ? "" : "/rezervari");

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 60);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  // The open menu covers the page: no scrolling behind it, Escape closes it.
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", esc);
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", esc);
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  const solid = scrolled || !over;
  const langs = (
    <div className="lang" role="group" aria-label={d.nav.lang}>
      {(["ro", "ru", "en"] as const).map((l) => (
        <Link key={l} href={`/${l}${here}`} aria-current={l === lang} hrefLang={l}>
          {l.toUpperCase()}
        </Link>
      ))}
    </div>
  );
  const bookBtn = (cls: string) =>
    book ? (
      <BookButton className={cls} property={property}>
        {d.nav.book}
      </BookButton>
    ) : (
      <a className={cls} href={`/${lang}#cauta`}>
        {d.nav.book}
      </a>
    );

  return (
    <>
      <header className={solid ? "solid" : "clear"}>
        <div className="nav">
          <a className="logo" href={home ? "#top" : `/${lang}`} aria-label={d.brand}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-mark.png" width="62" height="30" alt="" />
            <span>
              Naslavcea<small>{d.logoSub}</small>
            </span>
          </a>
          <nav className="links">
            {menu.map((m) =>
              m.sub ? (
                <div key={m.href} className="dd">
                  <a href={m.href} aria-haspopup="true">
                    {m.label}
                    <svg className="car" viewBox="0 0 10 6" aria-hidden="true">
                      <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.2" />
                    </svg>
                  </a>
                  <div className="ddp">
                    <div>
                      {m.sub.map((s) => (
                        <a key={s.href + s.label} href={s.href}>
                          {s.label}
                        </a>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <a key={m.href} href={m.href}>
                  {m.label}
                </a>
              ),
            )}
          </nav>
          {langs}
          <Link className="hadm" href="/admin" prefetch={false} aria-label={d.nav.admin} title={d.nav.admin}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="8" cy="15" r="4.2" fill="none" stroke="currentColor" strokeWidth="1.4" />
              <path d="M11 12l8-8m-3 3l2.5 2.5M14 9l2 2" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
          </Link>
          {bookBtn("btn line hbook")}
          <button className="burger" aria-label={d.nav.menu} aria-expanded={open} onClick={() => setOpen(true)}>
            <i />
            <i />
            <i />
          </button>
        </div>
      </header>
      {!over && <div className="hspace" aria-hidden="true" />}

      {open && (
        <div className="menu" role="dialog" aria-modal="true" aria-label={d.nav.menu}>
          <button className="mclose" aria-label="✕" onClick={() => setOpen(false)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 5l14 14M19 5L5 19" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
          <div className="min" onClick={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="mlogo" src="/logo.png" width="900" height="561" alt={d.brand} />
            <nav>
              {menu.map((m, i) => (
                <div key={m.href} className={`mi ${unfold === m.href ? "open" : ""}`} style={{ "--i": i } as React.CSSProperties}>
                  <div className="mrow">
                    <a href={m.href}>{m.label}</a>
                    {m.sub && (
                      <button
                        type="button"
                        className="mtog"
                        aria-expanded={unfold === m.href}
                        aria-label={m.label}
                        onClick={() => setUnfold(unfold === m.href ? null : m.href)}
                      >
                        <svg viewBox="0 0 10 6" aria-hidden="true">
                          <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.2" />
                        </svg>
                      </button>
                    )}
                  </div>
                  {m.sub && (
                    <div className="msub">
                      <div>
                        {m.sub.map((s) => (
                          <a key={s.href + s.label} href={s.href}>
                            {s.label}
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </nav>
            <div className="mfoot" style={{ "--i": menu.length } as React.CSSProperties}>
              {bookBtn("btn mbook")}
              {langs}
              <div className="mlinks">
                <Link href={trips} prefetch={false}>
                  {d.nav.myTrips}
                </Link>
                <Link href="/admin" prefetch={false}>
                  {d.nav.admin}
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
