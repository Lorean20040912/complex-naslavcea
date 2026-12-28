"use client";

import { useRef } from "react";
import { srcSet } from "@/lib/img";

export function Slides({ photos, labels }: { photos: { src: string; alt: string }[]; labels: { prev: string; next: string; photos: string } }) {
  const ref = useRef<HTMLDivElement>(null);
  const move = (dir: number) => ref.current?.scrollBy({ left: ref.current.clientWidth * dir, behavior: "smooth" });
  return (
    <div className="sw">
      <div className="slides" ref={ref}>
        {photos.map((p) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={p.src} src={p.src} srcSet={srcSet(p.src)} sizes="(max-width: 1000px) 100vw, 33vw" alt={p.alt} loading="lazy" decoding="async" />
        ))}
      </div>
      {photos.length > 1 && (
        <>
          <button type="button" className="arr l" aria-label={labels.prev} onClick={() => move(-1)}>
            ‹
          </button>
          <button type="button" className="arr r" aria-label={labels.next} onClick={() => move(1)}>
            ›
          </button>
          <span className="cnt">
            {photos.length} {labels.photos}
          </span>
        </>
      )}
    </div>
  );
}
