import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getDict, hasLocale, locales, type Dict, type Locale } from "@/lib/i18n";
import { HOUSES, SERVICES, houseBySlug, type House } from "@/lib/content";
import { Header } from "@/components/Header";
import { Effects } from "@/components/Effects";
import { BookingDialog } from "@/components/BookingDialog";
import { BookButton } from "@/components/BookButton";
import { Gallery } from "@/components/Gallery";
import { Footer, Head, HouseCard, Img, MobileBar, RoomCard, ServiceCard, siteData } from "@/components/Site";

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
    alternates: { languages: Object.fromEntries(locales.map((l) => [l, `/${l}/cazare/${slug}`])) },
    openGraph: { images: [h.cover.src] },
  };
}

export default async function HousePage({ params }: PageProps<"/[lang]/cazare/[slug]">) {
  const { lang, slug } = await params;
  const h = houseBySlug(slug);
  if (!hasLocale(lang) || !h) notFound();
  const d = getDict(lang);
  const services = SERVICES.filter((s) => s.at === h.slug);

  return (
    <>
      <Header lang={lang} d={d} home={false} path={`/cazare/${h.slug}`} book property={h.slug} />

      <section className="phero">
        <Img src={h.cover.src} alt={h.cover.alt[lang]} sizes="100vw" eager />
        <div className="in">
          <a className="crumb" href={`/${lang}#cazare`}>
            ← {d.houses.title}
          </a>
          <span className="kick light">
            {d.houses.pension} nr. {h.n}
          </span>
          <h1>{h.name}</h1>
          <p className="motto">{h.motto[lang]}</p>
        </div>
      </section>

      <section className="band">
        <div className="wrap intro2">
          <div>
            <p className="big">{h.intro[lang]}</p>
            {h.more && <p>{h.more[lang]}</p>}
            <BookButton className="btn" property={h.slug}>
              {d.houses.bookHere}
            </BookButton>
          </div>
          <div className="facil">
            <h3>{d.houses.facilities}</h3>
            <ul>
              {h.facilities[lang].map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="band tint" id="camere">
        <div className="wrap">
          <Head title={d.houses.rooms} lead={d.houses.roomsLead} />
          <Suspense fallback={<div className="houses" style={{ minHeight: 480 }} />}>
            <Rooms h={h} lang={lang} d={d} />
          </Suspense>
        </div>
      </section>

      {h.photos.length > 0 && (
        <section className="band">
          <div className="wrap">
            <Gallery title={d.houses.gallery} items={h.photos.map((p) => ({ src: p.src, alt: p.alt[lang] }))} labels={d.gallery} />
          </div>
        </section>
      )}

      {services.length > 0 && (
        <section className="band tint">
          <div className="wrap">
            <Head title={d.services.title} />
            <div className="sgrid">
              {services.map((s) => (
                <ServiceCard key={s.slug} s={s} lang={lang} d={d} />
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="band">
        <div className="wrap">
          <Head title={d.houses.others} />
          <div className="hgrid three">
            {HOUSES.filter((x) => x.slug !== h.slug).map((x) => (
              <HouseCard key={x.slug} h={x} lang={lang} d={d} />
            ))}
          </div>
        </div>
      </section>

      <Footer lang={lang} d={d} />
      <Effects upLabel={d.misc.up} />
      <MobileBar d={d} lang={lang} property={h.slug} />
    </>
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
