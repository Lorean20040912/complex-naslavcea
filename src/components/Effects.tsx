"use client";

import { useEffect, useState } from "react";

/**
 * Page effects in the style the client liked (complexcostesti.md):
 * blocks slide in softly as they come into view (cards from the right, the rest from below),
 * and a round "up" button shows after some scrolling.
 * Nothing is hidden without JavaScript, and people who ask their phone for less motion get none.
 */
const TARGETS: [string, string][] = [
  [".shead, .story > *, .hstory > *, .cband > *, .intro2 > *, .revs, .mgrid > *, .routebox, .facil", "up"],
  [".sgrid > *, .hgrid > *, .houses > *", "right"],
  [".feats > *, .fgrid > li, .pgrid > *, .partners > li, .contact .grid > *, .gal button", "up"],
  [".pband h2", "zoom"],
];

export function Effects({ upLabel }: { upLabel: string }) {
  const [up, setUp] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const pending = new Set<Element>();
    const show = (el: Element) => {
      el.classList.add("in");
      pending.delete(el);
      io.unobserve(el);
    };
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) show(e.target);
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    // a second check on scroll, in case the browser is slow to report what is on screen
    const check = () => {
      const h = window.innerHeight;
      for (const el of pending) {
        const r = el.getBoundingClientRect();
        if (r.top < h * 0.94 && r.bottom > 0) show(el);
      }
    };
    const scan = () => {
      for (const [sel, kind] of TARGETS) {
        const seen = new Map<Element, number>();
        document.querySelectorAll<HTMLElement>(sel).forEach((el) => {
          if (el.dataset.r) return;
          // stagger the cards of one row: 0, .12s, .24s, .36s
          const parent = el.parentElement!;
          const i = seen.get(parent) ?? 0;
          seen.set(parent, i + 1);
          el.style.setProperty("--d", `${(i % 4) * 0.12}s`);
          el.dataset.r = kind;
          pending.add(el);
          io.observe(el);
        });
      }
    };
    // start once the page has finished loading, so React has finished its own work on these blocks
    let t = 0;
    const mo = new MutationObserver(() => {
      clearTimeout(t);
      t = window.setTimeout(() => {
        scan();
        check();
      }, 150);
    });
    const start = () => {
      scan();
      check();
      // parts that arrive later (prices, room cards) get the effect too
      mo.observe(document.body, { childList: true, subtree: true });
    };
    let s0 = 0;
    if (document.readyState === "complete") s0 = window.setTimeout(start, 300);
    else window.addEventListener("load", () => (s0 = window.setTimeout(start, 300)), { once: true });
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => {
      io.disconnect();
      mo.disconnect();
      clearTimeout(t);
      clearTimeout(s0);
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, []);

  useEffect(() => {
    const on = () => setUp(window.scrollY > 700);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <button
      type="button"
      className={`totop${up ? " show" : ""}`}
      aria-label={upLabel}
      tabIndex={up ? 0 : -1}
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
    >
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
