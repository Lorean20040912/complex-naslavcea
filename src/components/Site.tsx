/** Pieces shared by the public pages: section titles, cards, the footer and the phone bar. */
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
        <span className="more">{d.houses.see} →</span>
      </div>
    </a>
  );
}

export function ServiceCard({ s, lang, d }: { s: Service; lang: Locale; d: Dict }) {
  return (
    <a className="scard" href={`/${lang}/servicii/${s.slug}`}>
      <Img src={s.cover.src} alt={s.cover.alt[lang]} sizes="(max-width: 700px) 92vw, (max-width: 1100px) 46vw, 25vw" />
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
      <Slides photos={u.photos.map((p) => ({ src: p.src, alt: p.alt[lang] }))} labels={d.houses} />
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
    <footer className="band">
      <div className="wrap fgrid">
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="flogo" src="/logo.png" width="900" height="561" alt={d.brand} loading="lazy" />
        </div>
        <div>
          <b>{d.contact.title}</b>
          <a href={`tel:${CONTACT.phone}`}>{CONTACT.phoneText}</a>
          {CONTACT.emails.map((e) => (
            <a key={e} href={`mailto:${e}`}>
              {e}
            </a>
          ))}
          <span style={{ whiteSpace: "pre-line" }}>{d.contact.addressText}</span>
          <a href={CONTACT.facebook} target="_blank" rel="noopener">
            Facebook
          </a>
          <a href={CONTACT.instagram} target="_blank" rel="noopener">
            Instagram
          </a>
        </div>
        <div>
          <b>{d.brand}</b>
          <a href={`/${lang}#cazare`}>{d.nav.houses}</a>
          <a href={`/${lang}#servicii`}>{d.nav.services}</a>
          <a href={`/${lang}/rezervari`}>👤 {d.nav.myTrips}</a>
          <a href={`/${lang}/confidentialitate`}>{d.nav.privacy}</a>
        </div>
      </div>
      <div className="wrap fbot">
        <span>
          © {d.brand} · {d.footer.rights}
        </span>
        <span>{d.footer.support}</span>
      </div>
    </footer>
  );
}

export function MobileBar({ d, book = true, lang, property }: { d: Dict; book?: boolean; lang: Locale; property?: string }) {
  return (
    <div className="mbar">
      <a className="btn ghost" href={`tel:${CONTACT.phone}`}>
        {d.hero.call}
      </a>
      {book ? (
        <BookButton className="btn" property={property}>
          {d.nav.book}
        </BookButton>
      ) : (
        <a className="btn" href={`/${lang}#cauta`}>
          {d.nav.book}
        </a>
      )}
    </div>
  );
}
