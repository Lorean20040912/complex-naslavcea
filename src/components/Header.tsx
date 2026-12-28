"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Dict, Locale } from "@/lib/i18n";
import { BookButton } from "./BookButton";

/**
 * `home`: on the main page the links scroll; on other pages they lead back to it.
 * `path`: the current page without the language ("/cazare/bobul-de-aur"), so switching language stays on it.
 * `book`: the "Book" button opens the booking form on this page (pages that have one); `property` preselects a guesthouse.
 */
export function Header({ lang, d, home = true, path, book = home, property }: { lang: Locale; d: Dict; home?: boolean; path?: string; book?: boolean; property?: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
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

  // Close the menu on a tap outside it or on Escape.
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", out);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", out);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <header>
      <div className="nav" ref={box}>
        <a className="logo" href={home ? "#top" : `/${lang}`} aria-label={d.brand}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-mark.png" width="62" height="30" alt="" />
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
        <div className="lang" role="group" aria-label={d.nav.lang}>
          {(["ro", "ru", "en"] as const).map((l) => (
            <Link key={l} href={`/${l}${here}`} aria-current={l === lang} hrefLang={l}>
              {l.toUpperCase()}
            </Link>
          ))}
        </div>
        <Link className="me-link" href={trips} prefetch={false} aria-label={d.nav.myTrips} title={d.nav.myTrips}>
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="8" r="4.2" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M3.5 21c1.2-4.2 4.6-6.3 8.5-6.3s7.3 2.1 8.5 6.3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <span>{d.nav.myTrips}</span>
        </Link>
        {book ? (
          <BookButton className="btn" property={property}>
            {d.nav.book}
          </BookButton>
        ) : (
          <a className="btn" href={`/${lang}#cauta`}>
            {d.nav.book}
          </a>
        )}
        <button className="more-btn" aria-label={d.nav.menu} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "✕" : "⋮"}
        </button>
        {open && (
          <div className="drop" onClick={() => setOpen(false)}>
            <Link className="trip-link" href={trips} prefetch={false}>
              👤 {d.nav.myTrips}
            </Link>
            <hr className="keep" />
            <div className="sec">
              {links.map(([href, label]) => (
                <a key={href} href={href}>
                  {label}
                </a>
              ))}
            </div>
            <hr />
            <Link className="adm-link" href="/admin" prefetch={false}>
              🔑 {d.nav.admin}
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
