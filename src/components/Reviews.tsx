"use client";

import { useState } from "react";

type Item = { who: string; text: string; photo?: string };

const initials = (who: string) =>
  who
    .replace(/[^A-ZĂÂÎȘȚ ]/g, "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("");

/** Recommendations as clickable round icons (photo when there is one, otherwise initials); the chosen one is read below. */
export function Reviews({ items, note }: { items: Item[]; note?: string }) {
  const [i, setI] = useState(0);
  const r = items[i];
  return (
    <div className="revs">
      <div className="revpick" role="tablist">
        {items.map((it, k) => (
          <button
            key={it.who}
            type="button"
            role="tab"
            aria-selected={k === i}
            className={k === i ? "on" : ""}
            onClick={() => setI(k)}
          >
            <span className="av" aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {it.photo ? <img src={it.photo} alt="" /> : initials(it.who)}
            </span>
            <span className="nm">{it.who}</span>
          </button>
        ))}
      </div>
      <figure className="revtext" role="tabpanel" key={r.who}>
        <blockquote>{r.text}</blockquote>
        <figcaption>
          {r.who}
          {note && <small>{note}</small>}
        </figcaption>
      </figure>
    </div>
  );
}
