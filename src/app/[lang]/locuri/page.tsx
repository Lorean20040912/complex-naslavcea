import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { fill, getDict, hasLocale, locales } from "@/lib/i18n";
import { CONTACT } from "@/lib/content";
import { AREAS, PLACES } from "@/lib/places";
import { Header } from "@/components/Header";
import { Effects } from "@/components/Effects";
import { Footer, Img, MobileBar, PlaceCard } from "@/components/Site";

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/locuri">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const d = getDict(lang);
  return {
    title: `${d.places.pageTitle} · ${d.brand}`,
    description: fill(d.places.pageLead, { n: PLACES.length }),
    alternates: { languages: Object.fromEntries(locales.map((l) => [l, `/${l}/locuri`])) },
    openGraph: { images: ["/img/prez-nistru.webp"] },
  };
}

/** All the sights of Ocnița district the client listed, grouped by village. */
export default async function PlacesPage({ params }: PageProps<"/[lang]/locuri">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = getDict(lang);

  return (
    <>
      <Header lang={lang} d={d} home={false} path="/locuri" book={false} />

      <section className="phero">
        <Img src="/img/prez-nistru-2.webp" alt={d.places.title} sizes="100vw" eager />
        <div className="in">
          <a className="crumb" href={`/${lang}#locuri`}>
            ← {d.places.back}
          </a>
          <span className="kick light">{d.places.title}</span>
          <h1>{d.places.pageTitle}</h1>
          <p className="motto">{fill(d.places.pageLead, { n: PLACES.length })}</p>
        </div>
      </section>

      <section className="band places">
        <div className="wrap">
          <nav className="pnav" aria-label={d.places.title}>
            {AREAS.map((a) => (
              <a key={a.slug} href={`#${a.slug}`}>
                {a.name[lang]}
              </a>
            ))}
          </nav>
          {AREAS.map((a) => (
            <div key={a.slug}>
              <h2 className="parea" id={a.slug}>
                {a.name[lang]}
              </h2>
              <div className="pgrid">
                {PLACES.filter((p) => p.area === a.slug).map((p) => (
                  <PlaceCard key={p.slug} p={p} lang={lang} d={d} />
                ))}
              </div>
            </div>
          ))}
          <p className="routebox">
            {d.places.route}
            <br />
            {fill(d.places.routeContact, { name: CONTACT.route.name })}: <a href={`tel:${CONTACT.route.phone}`}>{CONTACT.route.phoneText}</a>
          </p>
        </div>
      </section>

      <Footer lang={lang} d={d} />
      <Effects upLabel={d.misc.up} />
      <MobileBar d={d} lang={lang} book={false} />
    </>
  );
}
