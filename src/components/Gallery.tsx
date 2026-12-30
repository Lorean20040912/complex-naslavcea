"use client";

import { useRef, useState } from "react";
import { srcSet } from "@/lib/img";

type Item = { src: string; alt: string };

/**
 * How big each photo is in the mosaic on a computer (4 columns): "b" big (2×2), "w" wide (2×1), "" one cell.
 * Groups of five (one big photo, alternately on the left and on the right, and four small ones) fill whole rows;
 * the last group is shaped so that the mosaic always ends in a straight line, with no empty holes.
 */
function shapes(n: number): string[] {
  const small: Record<number, string[]> = {
    1: ["f"],
    2: ["b", "b"],
    3: ["b", "w", "w"],
    4: ["b", "w", "", ""],
  };
  if (n < 5) return small[n] ?? [];
  const last: Record<number, string[]> = {
    5: ["b", "", "", "", ""],
    6: ["w", "", "", "", "", "w"],
    7: ["w", "", "", "", "", "", ""],
    8: ["b", "w", "", "", "", "", "", ""],
    9: ["b", "", "", "", "", "", "", "", ""],
  };
  const tail = n % 5 === 0 ? 5 : (n % 5) + 5;
  const out: string[] = [];
  for (let g = 0; out.length < n - tail; g++) out.push(g % 2 ? "br" : "b", "", "", "", "");
  const end = last[tail].map((k) => (k === "b" && (out.length / 5) % 2 ? "br" : k));
  return [...out, ...end];
}

/** A mosaic of photos (as on complexcostesti.md); a tap opens the photo large, with arrows and the keyboard. */
export function Gallery({ items, labels, title }: { items: Item[]; labels: { prev: string; next: string; close: string }; title?: string }) {
  const strip = useRef<HTMLDivElement>(null);
  const dlg = useRef<HTMLDialogElement>(null);
  const [i, setI] = useState(0);
  const show = (n: number) => setI((n + items.length) % items.length);
  const cur = items[i];
  const shape = shapes(items.length);

  return (
    <>
      {title && <h2>{title}</h2>}
      <div className="gal" ref={strip}>
        {items.map((p, n) => (
          <button
            type="button"
            key={p.src}
            data-g={shape[n] || undefined}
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
