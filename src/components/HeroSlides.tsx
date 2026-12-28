"use client";

import { useEffect, useRef, useState } from "react";
import { srcSet } from "@/lib/img";

type Slide = { src: string; alt: string };

/**
 * Full-screen photo slideshow: a cheap cross-fade (opacity only), dots to pick a photo.
 * It stops while scrolled out of view, on mouse hover, and for visitors who prefer less motion,
 * so it never competes with scrolling.
 */
export function HeroSlides({ slides, dotLabel }: { slides: Slide[]; dotLabel: string }) {
  const label = (n: number) => dotLabel.replace("{n}", String(n));
  const box = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  const [hover, setHover] = useState(false);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (hover || !visible || slides.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setTimeout(() => setI((n) => (n + 1) % slides.length), 5500);
    return () => window.clearTimeout(t);
  }, [i, hover, visible, slides.length]);

  return (
    <div ref={box} className="hs" onPointerEnter={(e) => e.pointerType === "mouse" && setHover(true)} onPointerLeave={() => setHover(false)}>
      {slides.map((s, n) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={s.src}
          src={s.src}
          srcSet={srcSet(s.src)}
          sizes="100vw"
          decoding="async"
          alt={n === i ? s.alt : ""}
          aria-hidden={n !== i}
          className={n === i ? "on" : ""}
          // The first photo shows at once; the next one loads in advance, the rest when their turn comes.
          loading={n <= i + 1 ? "eager" : "lazy"}
          fetchPriority={n === 0 ? "high" : "low"}
        />
      ))}
      {slides.length > 1 && (
        <div className="dots">
          {slides.map((s, n) => (
            <button key={s.src} type="button" aria-label={label(n + 1)} aria-current={n === i} onClick={() => setI(n)} />
          ))}
        </div>
      )}
    </div>
  );
}
