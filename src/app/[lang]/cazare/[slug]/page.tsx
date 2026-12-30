import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { fill, getDict, hasLocale, lei, locales, type Dict, type Locale } from "@/lib/i18n";
import { maxPeople, perWord } from "@/lib/units";
import { Swipe } from "@/components/Swipe";
import { CONTACT, HOUSES, SERVICES, houseBySlug, type House } from "@/lib/content";
import { Header } from "@/components/Header";
import { Effects } from "@/components/Effects";
import { BookingDialog } from "@/components/BookingDialog";
import { BookButton } from "@/components/BookButton";
import { Gallery } from "@/components/Gallery";
import { Band, Footer, Head, HouseCard, Img, PageHero, RoomCard, ServiceCard, siteData } from "@/components/Site";

export function generateStaticParams() {
  return locales.flatMap((lang) => HOUSES.map((h) => ({ lang, slug: h.slug })));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/cazare/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  const h = houseBySlug(slug);
  if (!hasLocale(lang) || !h) return {};
  const d = getDict(lang);
  return {
    title: `${d.houses.pension} „${h.name}” · ${d.brand}`,
    description: h.intro[lang],
    alternates: { canonical: `/${lang}/cazare/${slug}`, languages: Object.fromEntries(locales.map((l) => [l, `/${l}/cazare/${slug}`])) },
    openGraph: { images: [h.cover.src] },
  };
}

export default async function HousePage({ params }: PageProps<"/[lang]/cazare/[slug]">) {
  const { lang, slug } = await params;
  const h = houseBySlug(slug);
  if (!hasLocale(lang) || !h) notFound();
  const d = getDict(lang);
  const services = SERVICES.filter((s) => s.at === h.slug || s.everywhere);

  const photos = [h.cover, ...h.photos];
  const pic = (n: number) => photos[Math.min(n, photos.length - 1)];

  return (
    <>
      <Header lang={lang} d={d} home={false} path={`/cazare/${h.slug}`} book property={h.slug} />

      <PageHero
        slides={photos.slice(0, 6).map((p) => ({ src: p.src, alt: p.alt[lang] }))}
        back={{ href: `/${lang}#cazare`, label: d.houses.title }}
        kick={`${d.houses.pension} nr. ${h.n}`}
        title={h.name}
        motto={h.motto[lang]}
        d={d}
        next="#despre"
      >
        <a className="btn line light" href="#camere">
          {d.houses.see}
        </a>
        <BookButton className="btn light" property={h.slug}>
          {d.houses.book}
        </BookButton>
      </PageHero>

      <section className="band" id="despre">
        <div className="wrap">
          <Head kicker={`${d.houses.pension} nr. ${h.n}`} title={d.houses.about} />
          <div className="hstory">
            <Img src={pic(1).src} alt={pic(1).alt[lang]} sizes="(max-width: 860px) 92vw, 45vw" />
            <div>
              <p className="big">{h.intro[lang]}</p>
              {h.more && <p>{h.more[lang]}</p>}
              <BookButton className="btn" property={h.slug}>
                {d.houses.bookHere}
              </BookButton>
            </div>
          </div>
          <Suspense fallback={<div className="feats facts" style={{ minHeight: 120 }} />}>
            <Facts h={h} d={d} lang={lang} />
          </Suspense>
        </div>
      </section>

      <section className="band tint">
        <div className="wrap">
          <Head title={d.houses.facilities} />
          <ul className="fgrid">
            {h.facilities[lang].map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="band" id="camere">
        <div className="wrap">
          <Head title={d.houses.rooms} lead={d.houses.roomsLead} />
          <Suspense fallback={<div className="houses" style={{ minHeight: 480 }} />}>
            <Rooms h={h} lang={lang} d={d} />
          </Suspense>
        </div>
      </section>

      {h.photos.length > 0 && (
        <section>
          <Band img={pic(2).src} title={d.houses.gallery} lead={h.motto[lang]} />
          <div className="wrap band">
            <Gallery items={h.photos.map((p) => ({ src: p.src, alt: p.alt[lang] }))} labels={d.gallery} />
          </div>
        </section>
      )}

      {services.length > 0 && (
        <section className="band tint">
          <div className="wrap">
            <Head title={d.services.title} />
            <Swipe className={services.length < 4 ? "sgrid three" : "sgrid"} label={d.services.title}>
              {services.map((s) => (
                <ServiceCard key={s.slug} s={s} lang={lang} d={d} />
              ))}
            </Swipe>
          </div>
        </section>
      )}

      <section className="contact">
        <div className="cband">
          <span className="kick">
            {d.houses.pension} nr. {h.n}
          </span>
          <h2>{fill(d.houses.ctaTitle, { name: h.name })}</h2>
          <p className="cnote">{d.houses.ctaLead}</p>
          <div className="cbtns">
            <BookButton className="btn" property={h.slug}>
              {d.houses.book}
            </BookButton>
            <a className="btn line" href={`tel:${CONTACT.phone}`}>
              {d.services.call} · {CONTACT.phoneText}
            </a>
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <Head title={d.houses.others} />
          <Swipe className="hgrid three" label={d.houses.others}>
            {HOUSES.filter((x) => x.slug !== h.slug).map((x) => (
              <HouseCard key={x.slug} h={x} lang={lang} d={d} />
            ))}
          </Swipe>
        </div>
      </section>

      <Footer lang={lang} d={d} />
      <Effects upLabel={d.misc.up} />
    </>
  );
}

/** Three numbers under the text: how many rooms, how many guests fit, the lowest price. */
async function Facts({ h, d, lang }: { h: House; d: Dict; lang: Locale }) {
  const data = await siteData();
  // Only the rooms count here; the attic is shown on its own, with its own price.
  const all = data.units.filter((u) => u.property === h.slug && u.kind !== "camping");
  const rooms = all.filter((u) => u.kind === "house");
  const mine = rooms.length ? rooms : all;
  if (!mine.length) return null;
  const min = mine.reduce((a, b) => (b.priceSummer < a.priceSummer ? b : a));
  return (
    <div className="feats facts">
      <div>
        <b>{mine.length}</b>
        {d.houses.factRooms}
      </div>
      <div>
        <b>{mine.reduce((t, u) => t + maxPeople(u), 0)}</b>
        {d.houses.factGuests}
      </div>
      <div>
        <b>
          <small>{d.houses.from}</small> {lei(min.priceSummer, lang)}
        </b>
        {perWord(min, d).replace(/^\/\s*/, "")}
      </div>
    </div>
  );
}

async function Rooms({ h, lang, d }: { h: House; lang: Locale; d: Dict }) {
  const data = await siteData();
  const units = data.units.filter((u) => u.property === h.slug);
  return (
    <>
      <div className="houses">
        {units.map((u) => (
          <RoomCard key={u.slug} u={u} lang={lang} d={d} />
        ))}
      </div>
      <BookingDialog lang={lang} d={d} data={data} />
    </>
  );
}
