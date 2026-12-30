/** Pieces shared by the public pages: section titles, cards, the footer and the phone bar. */
import Link from "next/link";
import { cache } from "react";
import { connection } from "next/server";
import { lei, type Dict, type Locale } from "@/lib/i18n";
import { getSiteData, type PublicUnit } from "@/lib/data";
import { srcSet } from "@/lib/img";
import { CONTACT, type House, type Service } from "@/lib/content";
import type { Place } from "@/lib/places";
import { maxPeople, perWord, shortName } from "@/lib/units";
import { BookButton } from "./BookButton";
import { Slides } from "./Slides";
import { HeroSlides } from "./HeroSlides";

/** Read once per request: prices, photos and availability change from the admin panel. */
export const siteData = cache(async () => {
  await connection();
  return getSiteData();
});

export function Head({ title, lead, kicker }: { title: string; lead?: string; kicker?: string }) {
  return (
    <div className="shead">
      {kicker && <span className="kick">{kicker}</span>}
      <h2>{title}</h2>
      {lead && <p className="lead">{lead}</p>}
    </div>
  );
}

/** A wide photo band with the title on it; the photo stays still while the page scrolls (as on complexcostesti.md). */
export function Band({ img, title, lead, id }: { img: string; title: string; lead?: string; id?: string }) {
  return (
    <div className="pband" id={id} style={{ backgroundImage: `url(${img})` }}>
      <div>
        <h2>{title}</h2>
        {lead && <p>{lead}</p>}
      </div>
    </div>
  );
}

/** A place to visit: photo (with its author, as the free licence asks) or a quiet card while there is no photo. */
export function PlaceCard({ p, lang, d }: { p: Place; lang: Locale; d: Dict }) {
  return (
    <article className={p.img ? "pl img" : "pl"} id={p.slug}>
      {p.img ? (
        <figure>
          <Img src={p.img.src} alt={p.img.alt[lang]} sizes="(max-width: 700px) 92vw, 33vw" />
          {p.img.credit && (
            <figcaption>
              <a href={p.img.credit.url} target="_blank" rel="noopener">
                {d.places.photo}: {p.img.credit.by} · {p.img.credit.lic}
              </a>
            </figcaption>
          )}
        </figure>
      ) : null}
      <div>
        <h3>{p.title[lang]}</h3>
        <p>{p.text[lang]}</p>
      </div>
    </article>
  );
}

export function Img({ src, alt, sizes, className, eager }: { src: string; alt: string; sizes: string; className?: string; eager?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className={className} src={src} srcSet={srcSet(src)} sizes={sizes} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" />
  );
}

/**
 * The big photo at the top of a guesthouse or service page: the same moving photos and the same words that rise
 * one after another as on the first page, plus a link back and the buttons.
 */
export function PageHero({
  slides,
  back,
  kick,
  title,
  motto,
  d,
  next,
  children,
}: {
  slides: { src: string; alt: string }[];
  back: { href: string; label: string };
  kick: string;
  title: string;
  motto: string;
  d: Dict;
  next: string;
  children?: React.ReactNode;
}) {
  return (
    <section className="hero sub" id="top">
      <HeroSlides slides={slides} dotLabel={d.hero.dot} />
      <div className="in">
        <a className="crumb" href={back.href}>
          ← {back.label}
        </a>
        <h1>
          <small>{kick}</small>
          <span className="ht">{title}</span>
        </h1>
        <p>{motto}</p>
        {children && <div className="hbtns">{children}</div>}
      </div>
      <a className="down" href={next} aria-label={d.houses.more}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 9l7 7 7-7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </a>
    </section>
  );
}

/** Lowest price shown on a guesthouse card: "de la 800 lei / cameră / noapte". */
export function fromPrice(units: PublicUnit[], d: Dict, lang: Locale) {
  const rooms = units.filter((u) => u.kind !== "camping");
  if (!rooms.length) return null;
  const min = rooms.reduce((a, b) => (b.priceSummer < a.priceSummer ? b : a));
  return `${d.houses.from} ${lei(min.priceSummer, lang)} ${perWord(min, d)}`;
}

export function HouseCard({ h, lang, d, units }: { h: House; lang: Locale; d: Dict; units?: PublicUnit[] }) {
  const mine = units?.filter((u) => u.property === h.slug && u.kind !== "camping") ?? [];
  const price = units ? fromPrice(mine, d, lang) : null;
  return (
    <a className="hcard" href={`/${lang}/cazare/${h.slug}`}>
      <Img src={h.cover.src} alt={h.cover.alt[lang]} sizes="(max-width: 700px) 92vw, (max-width: 1100px) 46vw, 25vw" />
      <div className="bd">
        <span className="kick">
          {d.houses.pension} nr. {h.n}
        </span>
        <h3>{h.name}</h3>
        <span className="motto">{h.motto[lang]}</span>
        {mine.length > 0 && (
          <span className="note">
            {d.houses.roomCount.replace("{n}", String(mine.length))} · {mine.reduce((t, u) => t + maxPeople(u), 0)} {d.booking.pers}
          </span>
        )}
        {price && <span className="from">{price}</span>}
        <span className="obtn-line">{d.houses.see}</span>
      </div>
    </a>
  );
}

export function ServiceCard({ s, lang, d }: { s: Service; lang: Locale; d: Dict }) {
  return (
    <a className="scard" href={`/${lang}/servicii/${s.slug}`}>
      {s.cover ? (
        <Img src={s.cover.src} alt={s.cover.alt[lang]} sizes="(max-width: 700px) 92vw, (max-width: 1100px) 46vw, 25vw" />
      ) : (
        <NoPhoto />
      )}
      <div className="bd">
        <h3>{s.title[lang]}</h3>
        <p>{s.short[lang]}</p>
        <span className="obtn-line">{d.services.more}</span>
      </div>
    </a>
  );
}

/** A bookable room: photos, beds, what is included, the price and the button. */
export function RoomCard({ u, lang, d }: { u: PublicUnit; lang: Locale; d: Dict }) {
  return (
    <article className="house">
      {u.photos.length ? <Slides photos={u.photos.map((p) => ({ src: p.src, alt: p.alt[lang] }))} labels={d.houses} /> : <NoPhoto />}
      <div className="bd">
        {u.tagline[lang] && <span className="tag">{u.tagline[lang]}</span>}
        <h3>{shortName(u.name[lang])}</h3>
        <span className="note">{u.rooms[lang]}</span>
        <ul>
          {u.features[lang].slice(u.kind === "camping" ? 0 : 1).map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
        <div className="ft">
          <span className="price">
            {lei(u.priceSummer, lang)} <span>{perWord(u, d)}</span>
            {u.priceWinter !== u.priceSummer && (
              <span className="wnote">
                {d.houses.winter}: {lei(u.priceWinter, lang)}
              </span>
            )}
            {u.winterFee > 0 && <span className="wnote">{d.houses.winterFee.replace("{fee}", lei(u.winterFee, lang))}</span>}
          </span>
          <BookButton className="btn" unit={u.slug}>
            {d.houses.book}
          </BookButton>
        </div>
      </div>
    </article>
  );
}

export function Footer({ lang, d }: { lang: Locale; d: Dict }) {
  return (
    <footer>
      <div className="wrap">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="flogo" src="/logo-white.png" width="900" height="561" alt={d.brand} loading="lazy" />
        <nav className="flinks">
          <a href={`/${lang}#cazare`}>{d.nav.houses}</a>
          <a href={`/${lang}#servicii`}>{d.nav.services}</a>
          <a href={`/${lang}/locuri`}>{d.nav.places}</a>
          <a href={`/${lang}#contact`}>{d.nav.contact}</a>
          <a href={`/${lang}/rezervari`}>{d.nav.myTrips}</a>
          <a href={`/${lang}/confidentialitate`}>{d.nav.privacy}</a>
        </nav>
        <p className="fcontact">
          <a href={`tel:${CONTACT.phone}`}>{CONTACT.phoneText}</a>
          <span aria-hidden="true"> · </span>
          <a href={`mailto:${CONTACT.emails[0]}`}>{CONTACT.emails[0]}</a>
        </p>
        <p className="fbot">
          © {d.brand} · {d.footer.rights}
          <br />
          {d.footer.support}
          <br />
          <Link href="/admin" prefetch={false}>
            {d.nav.admin}
          </Link>
        </p>
      </div>
    </footer>
  );
}

/** Where the complex has no photo of its own yet: a quiet drawn tent instead of a borrowed picture. */
export function NoPhoto() {
  return (
    <div className="nophoto">
      <svg viewBox="0 0 64 48" aria-hidden="true">
        <path d="M6 42 32 8l26 34M32 8v34M24 42l8-14 8 14M2 42h60" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
    </div>
  );
}
