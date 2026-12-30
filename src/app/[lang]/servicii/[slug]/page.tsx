import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { fill, getDict, hasLocale, locales, type Dict, type Locale } from "@/lib/i18n";
import { CONTACT, SERVICES, houseBySlug, serviceBySlug, type Service } from "@/lib/content";
import { BookButton } from "@/components/BookButton";
import { Swipe } from "@/components/Swipe";
import { Header } from "@/components/Header";
import { Effects } from "@/components/Effects";
import { BookingDialog } from "@/components/BookingDialog";
import { Gallery } from "@/components/Gallery";
import { Band, Footer, Head, PageHero, RoomCard, ServiceCard, siteData } from "@/components/Site";

export function generateStaticParams() {
  return locales.flatMap((lang) => SERVICES.map((s) => ({ lang, slug: s.slug })));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/servicii/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  const s = serviceBySlug(slug);
  if (!hasLocale(lang) || !s) return {};
  const d = getDict(lang);
  return {
    title: `${s.title[lang]} · ${d.brand}`,
    description: s.short[lang],
    alternates: { canonical: `/${lang}/servicii/${slug}`, languages: Object.fromEntries(locales.map((l) => [l, `/${l}/servicii/${slug}`])) },
    openGraph: s.cover ? { images: [s.cover.src] } : undefined,
  };
}

export default async function ServicePage({ params }: PageProps<"/[lang]/servicii/[slug]">) {
  const { lang, slug } = await params;
  const s = serviceBySlug(slug);
  if (!hasLocale(lang) || !s) notFound();
  const d = getDict(lang);
  const house = s.at ? houseBySlug(s.at) : undefined;
  const subject = encodeURIComponent(fill(d.services.mailSubject, { s: s.title[lang] }));
  const photos = s.cover ? [s.cover, ...s.photos] : s.photos;

  return (
    <>
      <Header lang={lang} d={d} home={false} path={`/servicii/${s.slug}`} book={Boolean(s.unit)} />

      <PageHero
        slides={photos.slice(0, 6).map((p) => ({ src: p.src, alt: p.alt[lang] }))}
        back={{ href: `/${lang}#servicii`, label: d.services.all }}
        kick={house ? house.name : d.services.title}
        title={s.title[lang]}
        motto={s.short[lang]}
        d={d}
        next="#despre"
      >
        {s.unit ? (
          <BookButton className="btn light" unit={s.unit}>
            {d.services.bookCamping}
          </BookButton>
        ) : (
          <a className="btn light" href="#oferta">
            {d.services.ask}
          </a>
        )}
        <a className="btn line light" href={`tel:${CONTACT.phone}`}>
          {d.services.call}
        </a>
      </PageHero>

      <section className="band" id="despre">
        <div className="wrap">
          <Head kicker={d.services.title} title={d.services.about} />
        </div>
        <div className="wrap intro2">
          <div>
            {s.text.map((p, i) => (
              <p key={i} className={i === 0 ? "big" : undefined}>
                {p[lang]}
              </p>
            ))}
            {house && (
              <p className="note">
                {d.services.at}{" "}
                <a href={`/${lang}/cazare/${house.slug}`}>
                  <b>{house.name}</b>
                </a>
              </p>
            )}
          </div>
          <div className="facil ask" id="oferta">
            {s.facts && (
              <ul>
                {s.facts[lang].map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            )}
            <h3>{d.services.ask}</h3>
            <p>{d.services.askText}</p>
            <div className="askbtns">
              <a className="btn" href={`tel:${CONTACT.phone}`}>
                {d.services.call} · {CONTACT.phoneText}
              </a>
              <a className="btn ghost" href={`mailto:${CONTACT.emails[0]}?subject=${subject}`}>
                {d.services.write}
              </a>
              <a className="btn ghost" href={`https://wa.me/${CONTACT.phone.slice(1)}`} target="_blank" rel="noopener">
                WhatsApp
              </a>
            </div>
          </div>
        </div>
      </section>

      {s.unit && (
        <section className="band tint">
          <div className="wrap">
            <Suspense fallback={<div className="houses" style={{ minHeight: 420 }} />}>
              <Bookable s={s} lang={lang} d={d} />
            </Suspense>
          </div>
        </section>
      )}

      {photos.length > 1 && (
        <section>
          <Band img={photos[Math.min(1, photos.length - 1)].src} title={d.services.photos} lead={s.short[lang]} />
          <div className="wrap band">
            <Gallery items={photos.map((p) => ({ src: p.src, alt: p.alt[lang] }))} labels={d.gallery} />
          </div>
        </section>
      )}

      <section className="band tint">
        <div className="wrap">
          <Head title={d.services.all} />
          <Swipe className="sgrid" label={d.services.all}>
            {SERVICES.filter((x) => x.slug !== s.slug).map((x) => (
              <ServiceCard key={x.slug} s={x} lang={lang} d={d} />
            ))}
          </Swipe>
        </div>
      </section>

      <Footer lang={lang} d={d} />
      <Effects upLabel={d.misc.up} />
    </>
  );
}

async function Bookable({ s, lang, d }: { s: Service; lang: Locale; d: Dict }) {
  const data = await siteData();
  const list = [s.unit, ...(s.also ?? [])].map((slug) => data.units.find((x) => x.slug === slug)).filter((x) => x !== undefined);
  if (!list.length) return null;
  return (
    <>
      <div className="houses one">
        {list.map((u) => (
          <RoomCard key={u.slug} u={u} lang={lang} d={d} />
        ))}
      </div>
      <BookingDialog lang={lang} d={d} data={data} />
    </>
  );
}
