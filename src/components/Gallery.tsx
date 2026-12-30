"use client";

import { useRef, useState } from "react";
import { srcSet } from "@/lib/img";

type Item = { src: string; alt: string };

/** A mosaic of photos (as on complexcostesti.md); a tap opens the photo large, with arrows and the keyboard. */
export function Gallery({ items, labels, title }: { items: Item[]; labels: { prev: string; next: string; close: string }; title?: string }) {
  const strip = useRef<HTMLDivElement>(null);
  const dlg = useRef<HTMLDialogElement>(null);
  const [i, setI] = useState(0);
  const show = (n: number) => setI((n + items.length) % items.length);
  const cur = items[i];

  return (
    <>
      {title && <h2>{title}</h2>}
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
            <img src={p.src} srcSet={srcSet(p.src)} sizes="(max-width: 700px) 92vw, 50vw" alt={p.alt} loading="lazy" decoding="async" />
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
