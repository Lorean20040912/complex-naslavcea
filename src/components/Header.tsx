"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Dict, Locale } from "@/lib/i18n";
import { BookButton } from "./BookButton";

/**
 * Like complexcostesti.md: over the big photo the bar is clear (white letters, on a phone only the menu button);
 * after a little scrolling it turns into a light bar with the logo. The menu opens over the whole screen.
 * `home`: on the main page the links scroll; on other pages they lead back to it.
 * `path`: the current page without the language ("/cazare/bobul-de-aur"), so switching language stays on it.
 * `book`: the "Book" button opens the booking form on this page (pages that have one); `property` preselects a guesthouse.
 * `over`: the page starts with a big photo the bar sits on; pages without one get a light bar from the start.
 */
export function Header({
  lang,
  d,
  home = true,
  path,
  book = home,
  property,
  over = true,
}: {
  lang: Locale;
  d: Dict;
  home?: boolean;
  path?: string;
  book?: boolean;
  property?: string;
  over?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const links: [string, string][] = [
    ["#despre", d.nav.about],
    ["#cazare", d.nav.houses],
    ["#servicii", d.nav.services],
    ["#locuri", d.nav.places],
    ["#galerie", d.nav.gallery],
    ["#diverse", d.nav.misc],
    ["#contact", d.nav.contact],
  ].map(([h, l]) => [home ? h : `/${lang}${h}`, l]);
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
            <img src={solid ? "/logo-mark.png" : "/logo-mark-white.png"} width="62" height="30" alt="" />
            <span>
              Naslavcea<small>{d.logoSub}</small>
            </span>
          </a>
          <nav className="links">
            {links.map(([href, label]) => (
              <a key={href} href={href}>
                {label}
              </a>
            ))}
          </nav>
          {langs}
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
          <div className="min" onClick={(e) => (e.target as HTMLElement).closest("a,button") && setOpen(false)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="mlogo" src="/logo.png" width="900" height="561" alt={d.brand} />
            <nav>
              {links.map(([href, label]) => (
                <a key={href} href={href}>
                  {label}
                </a>
              ))}
            </nav>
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
      )}
    </>
  );
}
