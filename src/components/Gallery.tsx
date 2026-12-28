"use client";

import { useRef, useState } from "react";
import { srcSet } from "@/lib/img";

type Item = { src: string; alt: string };

/** A swipeable strip of photos; a tap opens the photo large, with arrows and the keyboard. */
export function Gallery({ items, labels, title }: { items: Item[]; labels: { prev: string; next: string; close: string }; title?: string }) {
  const strip = useRef<HTMLDivElement>(null);
  const dlg = useRef<HTMLDialogElement>(null);
  const [i, setI] = useState(0);
  const show = (n: number) => setI((n + items.length) % items.length);
  const scroll = (dir: number) => strip.current?.scrollBy({ left: strip.current.clientWidth * 0.8 * dir, behavior: "smooth" });
  const cur = items[i];

  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "end", gap: 16, flexWrap: "wrap" }}>
        {title ? <h2 style={{ margin: 0 }}>{title}</h2> : <span />}
        <div className="galnav">
          <button type="button" aria-label={labels.prev} onClick={() => scroll(-1)}>
            ←
          </button>
          <button type="button" aria-label={labels.next} onClick={() => scroll(1)}>
            →
          </button>
        </div>
      </div>
      <div className="gal" ref={strip}>
        {items.map((p, n) => (
          <button
            type="button"
            key={p.src}
            aria-label={p.alt}
            onClick={() => {
              setI(n);
              dlg.current?.showModal();
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.src} srcSet={srcSet(p.src)} sizes="(max-width: 700px) 80vw, 40vw" alt={p.alt} loading="lazy" decoding="async" />
          </button>
        ))}
      </div>
      <dialog
        ref={dlg}
        className="lb"
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") show(i - 1);
          if (e.key === "ArrowRight") show(i + 1);
        }}
      >
        <div className="dh">
          <h3 style={{ fontSize: 16, fontFamily: "var(--sans)" }}>
            {cur.alt} · {i + 1} / {items.length}
          </h3>
          <button type="button" className="x" aria-label={labels.prev} onClick={() => show(i - 1)}>
            ←
          </button>
          <button type="button" className="x" aria-label={labels.next} onClick={() => show(i + 1)}>
            →
          </button>
          <button type="button" className="x" aria-label={labels.close} onClick={() => dlg.current?.close()}>
            ✕
          </button>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={cur.src} alt={cur.alt} />
      </dialog>
    </>
  );
}
