"use client";

import { useEffect, useRef, useState } from "react";
import { srcSet } from "@/lib/img";

type Slide = { src: string; alt: string };

const EVERY = 7000;

/**
 * The big photo at the top. Each photo comes in softly over the one before (no dark gap), and while it shows it
 * slowly drifts closer, each one from another corner. Thin lines at the bottom fill up with time and let a visitor
 * pick a photo. On a computer, on scroll, the photo moves slower than the page (depth) and the words fade away;
 * on a phone the photo and the words simply scroll with the page, which feels calmer on a small screen.
 * It pauses while out of view, on mouse hover, and for visitors who prefer less motion.
 */
export function HeroSlides({ slides, dotLabel }: { slides: Slide[]; dotLabel: string }) {
  const label = (n: number) => dotLabel.replace("{n}", String(n));
  const box = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  const [prev, setPrev] = useState(-1);
  const [hover, setHover] = useState(false);
  const [visible, setVisible] = useState(true);
  const [still, setStill] = useState(false);

  const go = (n: number) => {
    if (n === i) return;
    setPrev(i);
    setI(n);
  };

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.15 });
    io.observe(el);
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const t = window.setTimeout(() => setStill(mq.matches), 0);
    return () => {
      io.disconnect();
      window.clearTimeout(t);
    };
  }, []);

  useEffect(() => {
    if (hover || !visible || still || slides.length < 2) return;
    const t = window.setTimeout(() => {
      setPrev(i);
      setI((i + 1) % slides.length);
    }, EVERY);
    return () => window.clearTimeout(t);
  }, [i, hover, visible, still, slides.length]);

  // Depth on scroll: the hero gets the scrolled distance, CSS moves the photo and the words with it.
  useEffect(() => {
    const hero = box.current?.parentElement;
    if (!hero || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const phone = window.matchMedia("(max-width: 760px)");
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => hero.style.setProperty("--sy", phone.matches ? "0" : String(Math.min(window.scrollY, window.innerHeight))));
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", on);
    };
  }, []);

  return (
    <div
      ref={box}
      className={`hs ${hover ? "paused" : ""}`}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHover(true)}
      onPointerLeave={() => setHover(false)}
    >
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
          className={n === i ? "on" : n === prev ? "was" : ""}
          style={{ "--k": n % 4 } as React.CSSProperties}
          // The first photo shows at once; the next one loads in advance, the rest when their turn comes.
          loading={n <= i + 1 ? "eager" : "lazy"}
          fetchPriority={n === 0 ? "high" : "low"}
        />
      ))}
      {slides.length > 1 && (
        <div className="bars">
          {slides.map((s, n) => (
            <button key={s.src} type="button" aria-label={label(n + 1)} aria-current={n === i} onClick={() => go(n)}>
              <i key={n === i ? `on${i}` : "off"} style={{ animationDuration: `${EVERY}ms` }} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
