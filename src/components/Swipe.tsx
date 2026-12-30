"use client";

import { Children, useEffect, useRef, useState, type ReactNode } from "react";

/**
 * A row of cards. On a computer it is a normal grid; on a phone the cards slide sideways with a finger,
 * each one stops in the middle, the next one peeks in from the edge, and small lines below show where you are
 * (a tap on a line goes to that card). This keeps the page short and pleasant on a phone.
 */
export function Swipe({ className, label, children }: { className: string; label: string; children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const count = Children.count(children);

  useEffect(() => {
    const el = row.current;
    if (!el) return;
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const kids = [...el.children] as HTMLElement[];
        const mid = el.scrollLeft + el.clientWidth / 2;
        let best = 0;
        let dist = Infinity;
        kids.forEach((k, n) => {
          const d = Math.abs(k.offsetLeft + k.offsetWidth / 2 - mid);
          if (d < dist) {
            dist = d;
            best = n;
          }
        });
        setAt(best);
      });
    };
    el.addEventListener("scroll", on, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("scroll", on);
    };
  }, []);

  const go = (n: number) => {
    const el = row.current;
    const k = el?.children[n] as HTMLElement | undefined;
    if (el && k) el.scrollTo({ left: k.offsetLeft - (el.clientWidth - k.offsetWidth) / 2, behavior: "smooth" });
  };

  return (
    <div className="swbox">
      <div ref={row} className={`${className} swr`}>
        {children}
      </div>
      {count > 1 && (
        <div className="swdots" role="group" aria-label={label}>
          {Array.from({ length: count }, (_, n) => (
            <button key={n} type="button" aria-label={`${n + 1} / ${count}`} aria-current={n === at} onClick={() => go(n)} />
          ))}
        </div>
      )}
    </div>
  );
}
