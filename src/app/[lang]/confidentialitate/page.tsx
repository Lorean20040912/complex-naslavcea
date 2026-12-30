import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDict, hasLocale } from "@/lib/i18n";
import { Header } from "@/components/Header";
import { TripsFooter } from "@/components/trips/TripsFooter";

export async function generateMetadata({ params }: PageProps<"/[lang]/confidentialitate">): Promise<Metadata> {
  const { lang } = await params;
  return hasLocale(lang) ? { title: `${getDict(lang).privacy.title} · ${getDict(lang).brand}`, alternates: { canonical: `/${lang}/confidentialitate` } } : {};
}

/** Privacy policy: also the address Google and Facebook ask for. */
export default async function Privacy({ params }: PageProps<"/[lang]/confidentialitate">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = getDict(lang);
  const p = d.privacy;
  return (
    <>
      <Header lang={lang} d={d} home={false} over={false} />
      <main className="trips legal">
        <h1>{p.title}</h1>
        <p className="lead">{p.updated}</p>
        {p.sections.map(([h, t]) => (
          <section key={h} className="tpanel">
            <h2>{h}</h2>
            <p>{t}</p>
          </section>
        ))}
        <section className="tpanel" id="stergere">
          <h2>{p.deleteTitle}</h2>
          <p>{p.deleteText}</p>
        </section>
      </main>
      <TripsFooter d={d} lang={lang} />
    </>
  );
}
