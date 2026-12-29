import { Suspense } from "react";
import { notFound } from "next/navigation";
import { fill, getDict, hasLocale, type Dict, type Locale } from "@/lib/i18n";
import { CONTACT, HOUSES, PARTNERS, REVIEWS, SERVICES } from "@/lib/content";
import { FEATURED, PLACES } from "@/lib/places";
import { Header } from "@/components/Header";
import { BookingDialog } from "@/components/BookingDialog";
import { SearchBar } from "@/components/SearchBar";
import { Gallery } from "@/components/Gallery";
import { Reviews } from "@/components/Reviews";
import { Ico } from "@/components/Ico";
import { HeroSlides } from "@/components/HeroSlides";
import { Band, Footer, Head, HouseCard, Img, MobileBar, PlaceCard, ServiceCard, siteData } from "@/components/Site";
import { Effects } from "@/components/Effects";

const PLACE = encodeURIComponent("Naslavcea, Ocnița, Moldova");
const MAPS = `https://www.google.com/maps/search/?api=1&query=${PLACE}`;
const ROUTE = `https://www.google.com/maps/dir/?api=1&destination=${PLACE}`;

const HERO = [
  ["prez-nistru", { ro: "Nistrul văzut de sus, șerpuind printre păduri", ru: "Днестр сверху, петляющий среди лесов", en: "The Dniester from above, winding through forests" }],
  ["p1-casa", { ro: "Pensiunea La Beciul din Stâncă, cu liliac înflorit", ru: "Пансион La Beciul din Stâncă с цветущей сиренью", en: "La Beciul din Stâncă, with lilac in bloom" }],
  ["s-foisor-1", { ro: "Nistrul văzut din foișor, printre perdele albe", ru: "Днестр из беседки, между белыми занавесками", en: "The Dniester seen from the gazebo, between white curtains" }],
  ["p3-alee-seara", { ro: "Aleea luminată seara, la pensiunea Între Ape și Cer", ru: "Освещённая вечером дорожка в пансионе Între Ape și Cer", en: "The path lit up at night at Între Ape și Cer" }],
  ["s-degust-3", { ro: "Beciul de la Nord, cu masa de degustare", ru: "Северный погреб с дегустационным столом", en: "The North Cellar, with the tasting table" }],
  ["s-mica-1", { ro: "Sala „Casa Mică”, cu acoperiș de stuf", ru: "Зал «Каса Микэ» с камышовой крышей", en: "The „Casa Mică” hall, with its reed roof" }],
] as const;

/** A mix from all four guesthouses and the services, for the gallery band. */
const GALLERY = [
  HOUSES[0].photos[0], HOUSES[2].photos[0], SERVICES[3].photos[1], HOUSES[0].photos[3], HOUSES[2].photos[3], SERVICES[0].photos[6],
  HOUSES[2].photos[5], HOUSES[0].photos[10], SERVICES[5].photos[1], HOUSES[1].photos[2], SERVICES[2].photos[0], HOUSES[2].photos[11],
  SERVICES[0].photos[3], HOUSES[0].photos[1], SERVICES[2].photos[4], HOUSES[2].photos[6],
];

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = getDict(lang);

  return (
    <>
      <Header lang={lang} d={d} />

      <section className="hero" id="top">
        <HeroSlides slides={HERO.map(([k, alt]) => ({ src: `/img/${k}.webp`, alt: alt[lang] }))} dotLabel={d.hero.dot} />
        <div className="in">
          <span className="kick light">{d.hero.kicker}</span>
          <h1>{d.hero.title}</h1>
          <p>{d.hero.text}</p>
          <div className="hbtns">
            <a className="btn" href="#cauta">
              {d.hero.cta}
            </a>
            <a className="btn ghost light" href="#cazare">
              {d.hero.more}
            </a>
          </div>
        </div>
        <a className="down" href="#despre" aria-label={d.hero.more}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 9l7 7 7-7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </a>
      </section>
      <div id="cauta">
        <Suspense fallback={<div className="search" style={{ minHeight: 84 }} />}>
          <Search lang={lang} d={d} />
        </Suspense>
      </div>

      <section className="band" id="despre">
        <div className="wrap">
          <Head title={d.about.title} lead={d.about.lead} />
          <div className="feats swipe">
            {d.about.items.map((f) => (
              <div key={f.b}>
                <b>{f.b}</b>
                {f.t}
              </div>
            ))}
          </div>
          <div className="story">
            <Img src="/img/prez-gazda.webp" alt={d.about.hostAlt} sizes="(max-width: 860px) 92vw, 40vw" />
            <div>
              <h3>{d.about.storyTitle}</h3>
              <p>{d.about.p1}</p>
              <p>{d.about.p2}</p>
              <blockquote>{d.about.quote}</blockquote>
            </div>
          </div>
        </div>
      </section>

      <section className="band tint" id="cazare">
        <div className="wrap">
          <Head title={d.houses.title} lead={d.houses.lead} />
          <Suspense fallback={<Houses lang={lang} d={d} />}>
            <HousesWithPrices lang={lang} d={d} />
          </Suspense>
        </div>
      </section>

      <section id="servicii">
        <Band img="/img/s-foisor-2.webp" title={d.services.title} lead={d.services.lead} />
        <div className="wrap band">
          <div className="sgrid swipe">
            {SERVICES.map((s) => (
              <ServiceCard key={s.slug} s={s} lang={lang} d={d} />
            ))}
          </div>
        </div>
      </section>

      <section className="places" id="locuri">
        <Band img="/img/prez-nistru-2.webp" title={d.places.title} lead={d.places.lead} />
        <div className="wrap band">
          <div className="pgrid swipe">
            {FEATURED.map((slug) => PLACES.find((p) => p.slug === slug)!).map((p) => (
              <PlaceCard key={p.slug} p={p} lang={lang} d={d} />
            ))}
          </div>
          <p className="center">
            <a className="obtn-line" href={`/${lang}/locuri`}>
              {fill(d.places.all, { n: PLACES.length })}
            </a>
          </p>
          <p className="routebox">
            {d.places.route}
            <br />
            {fill(d.places.routeContact, { name: CONTACT.route.name })}: <a href={`tel:${CONTACT.route.phone}`}>{CONTACT.route.phoneText}</a>
          </p>
        </div>
      </section>

      <section className="band" id="galerie">
        <div className="wrap">
          <Gallery title={d.gallery.title} items={GALLERY.map((p) => ({ src: p.src, alt: p.alt[lang] }))} labels={d.gallery} />
        </div>
      </section>

      <section className="band tint" id="diverse">
        <div className="wrap">
          <Head title={d.misc.title} />
          <h3 className="subh">{d.misc.reviews}</h3>
          <p className="subl">{d.misc.reviewsLead}</p>
          <Reviews items={REVIEWS.map((r) => ({ who: r.who, text: r.text[lang] }))} note={lang !== "ro" ? d.misc.translated : undefined} />

          <h3 className="subh">{d.misc.partners}</h3>
          <p className="subl">{d.misc.partnersLead}</p>
          <ul className="partners">
            {PARTNERS.map((p) => {
              const inner = (
                <>
                  <span className="plogo">
                    {p.logo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.logo} alt="" loading="lazy" />
                    ) : (
                      <span className="mono" aria-hidden="true">
                        {p.mono}
                      </span>
                    )}
                  </span>
                  <span className="pn">{p.name}</span>
                </>
              );
              return (
                <li key={p.name}>
                  {p.url ? (
                    <a href={p.url} target="_blank" rel="noopener">
                      {inner}
                    </a>
                  ) : (
                    <div>{inner}</div>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="mgrid">
            <div>
              <h3 className="subh">{d.misc.video}</h3>
              <video className="vid" src="/video/naslavcea.mp4" controls preload="metadata" playsInline />
              <a className="note" href={CONTACT.facebookVideo} target="_blank" rel="noopener">
                {d.misc.videoMore} →
              </a>
            </div>
            <div>
              <h3 className="subh">{d.misc.follow}</h3>
              <div className="social">
                <a href={CONTACT.facebook} target="_blank" rel="noopener">
                  <Ico name="fb" /> Facebook
                </a>
                <a href={CONTACT.instagram} target="_blank" rel="noopener">
                  <Ico name="ig" /> Instagram
                </a>
                <a href={`https://wa.me/${CONTACT.phone.slice(1)}`} target="_blank" rel="noopener">
                  <Ico name="wa" /> WhatsApp
                </a>
                <a href={`viber://chat?number=%2B${CONTACT.phone.slice(1)}`}>
                  <Ico name="vb" /> Viber
                </a>
                <a href={CONTACT.moldovaTravel} target="_blank" rel="noopener">
                  <Ico name="mt" /> {d.misc.moldovaTravel}
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="band contact" id="contact">
        <div className="wrap">
          <Head title={d.contact.title} />
          <div className="grid">
            <div className="c">
              <b>{d.contact.host}</b>
              <span>{CONTACT.host}</span>
              <a href={`tel:${CONTACT.phone}`}>{CONTACT.phoneText}</a>
            </div>
            <div className="c">
              <b>{d.contact.email}</b>
              {CONTACT.emails.map((e) => (
                <a key={e} href={`mailto:${e}`}>
                  {e}
                </a>
              ))}
            </div>
            <div className="c">
              <b>{d.contact.address}</b>
              <span style={{ whiteSpace: "pre-line" }}>{d.contact.addressText}</span>
              <a href={MAPS} target="_blank" rel="noopener">
                {d.contact.maps}
              </a>
            </div>
          </div>
          <div className="map" id="harta">
            <iframe
              title={d.contact.mapTitle}
              src={`https://maps.google.com/maps?q=${PLACE}&z=12&hl=${lang}&output=embed`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
            <div className="mapbar">
              <span>
                <b>Naslavcea</b> · {d.contact.mapNote}
              </span>
              <a className="btn" href={ROUTE} target="_blank" rel="noopener">
                {d.contact.route}
              </a>
            </div>
          </div>
        </div>
      </section>

      <Footer lang={lang} d={d} />
      <Effects upLabel={d.misc.up} />
      <MobileBar d={d} lang={lang} />
      <Suspense fallback={null}>
        <Dialog lang={lang} d={d} />
      </Suspense>
    </>
  );
}

function Houses({ lang, d }: { lang: Locale; d: Dict }) {
  return (
    <div className="hgrid swipe">
      {HOUSES.map((h) => (
        <HouseCard key={h.slug} h={h} lang={lang} d={d} />
      ))}
    </div>
  );
}

async function HousesWithPrices({ lang, d }: { lang: Locale; d: Dict }) {
  const data = await siteData();
  return (
    <div className="hgrid swipe">
      {HOUSES.map((h) => (
        <HouseCard key={h.slug} h={h} lang={lang} d={d} units={data.units} />
      ))}
    </div>
  );
}

async function Search({ lang, d }: { lang: Locale; d: Dict }) {
  const data = await siteData();
  return <SearchBar lang={lang} d={d} units={data.units} properties={data.properties} />;
}

async function Dialog({ lang, d }: { lang: Locale; d: Dict }) {
  const data = await siteData();
  return <BookingDialog lang={lang} d={d} data={data} />;
}
