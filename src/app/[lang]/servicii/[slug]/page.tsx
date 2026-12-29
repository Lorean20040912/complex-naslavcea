import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { fill, getDict, hasLocale, locales, type Dict, type Locale } from "@/lib/i18n";
import { CONTACT, SERVICES, houseBySlug, serviceBySlug, type Service } from "@/lib/content";
import { Header } from "@/components/Header";
import { Effects } from "@/components/Effects";
import { BookingDialog } from "@/components/BookingDialog";
import { Gallery } from "@/components/Gallery";
import { Footer, Head, Img, MobileBar, RoomCard, ServiceCard, siteData } from "@/components/Site";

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
    alternates: { languages: Object.fromEntries(locales.map((l) => [l, `/${l}/servicii/${slug}`])) },
    openGraph: { images: [s.cover.src] },
  };
}

export default async function ServicePage({ params }: PageProps<"/[lang]/servicii/[slug]">) {
  const { lang, slug } = await params;
  const s = serviceBySlug(slug);
  if (!hasLocale(lang) || !s) notFound();
  const d = getDict(lang);
  const house = s.at ? houseBySlug(s.at) : undefined;
  const subject = encodeURIComponent(fill(d.services.mailSubject, { s: s.title[lang] }));
  const photos = [s.cover, ...s.photos];

  return (
    <>
      <Header lang={lang} d={d} home={false} path={`/servicii/${s.slug}`} book={Boolean(s.unit)} />

      <section className="phero">
        <Img src={s.cover.src} alt={s.cover.alt[lang]} sizes="100vw" eager />
        <div className="in">
          <a className="crumb" href={`/${lang}#servicii`}>
            ← {d.services.all}
          </a>
          <span className="kick light">{d.services.title}</span>
          <h1>{s.title[lang]}</h1>
          <p className="motto">{s.short[lang]}</p>
        </div>
      </section>

      <section className="band">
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
          <div className="facil ask">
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
        <section className="band">
          <div className="wrap">
            <Gallery title={d.services.photos} items={photos.map((p) => ({ src: p.src, alt: p.alt[lang] }))} labels={d.gallery} />
          </div>
        </section>
      )}

      <section className="band tint">
        <div className="wrap">
          <Head title={d.services.all} />
          <div className="sgrid">
            {SERVICES.filter((x) => x.slug !== s.slug).map((x) => (
              <ServiceCard key={x.slug} s={x} lang={lang} d={d} />
            ))}
          </div>
        </div>
      </section>

      <Footer lang={lang} d={d} />
      <Effects upLabel={d.misc.up} />
      <MobileBar d={d} lang={lang} book={Boolean(s.unit)} />
    </>
  );
}

async function Bookable({ s, lang, d }: { s: Service; lang: Locale; d: Dict }) {
  const data = await siteData();
  const u = data.units.find((x) => x.slug === s.unit);
  if (!u) return null;
  return (
    <>
      <div className="houses one">
        <RoomCard u={u} lang={lang} d={d} />
      </div>
      <BookingDialog lang={lang} d={d} data={data} />
    </>
  );
}
