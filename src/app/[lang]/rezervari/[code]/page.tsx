import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { getDict, hasLocale, type Dict, type Locale } from "@/lib/i18n";
import { currentGuest } from "@/lib/guest";
import { canSee, tripByCode } from "@/lib/trips";
import { getSettings } from "@/lib/data";
import { todayInMoldova } from "@/lib/dates";
import { Header } from "@/components/Header";
import { TripDetail } from "@/components/trips/TripViews";
import { TripsFooter } from "@/components/trips/TripsFooter";

export async function generateMetadata({ params }: PageProps<"/[lang]/rezervari/[code]">): Promise<Metadata> {
  const { lang } = await params;
  return hasLocale(lang) ? { title: `${getDict(lang).trips.title} · ${getDict(lang).brand}`, robots: { index: false }, referrer: "no-referrer" } : {};
}

/** The booking code is only known at request time, so the whole page streams behind a placeholder. */
export default function TripPage({ params, searchParams }: PageProps<"/[lang]/rezervari/[code]">) {
  return (
    <Suspense fallback={<main className="trips"><div className="tpanel skeleton" /></main>}>
      <Page params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Page({ params, searchParams }: Pick<PageProps<"/[lang]/rezervari/[code]">, "params" | "searchParams">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = getDict(lang);
  return (
    <>
      <Header lang={lang} d={d} home={false} over={false} />
      <main className="trips">
        <Body lang={lang} d={d} params={params} searchParams={searchParams} />
      </main>
      <TripsFooter d={d} lang={lang} />
    </>
  );
}

async function Body({ lang, d, params, searchParams }: {
  lang: Locale;
  d: Dict;
  params: PageProps<"/[lang]/rezervari/[code]">["params"];
  searchParams: PageProps<"/[lang]/rezervari/[code]">["searchParams"];
}) {
  await connection();
  const t = d.trips;
  const { code } = await params;
  const k = (await searchParams).k;
  const key = typeof k === "string" ? k : "";
  const guest = await currentGuest();
  const b = await tripByCode(code);

  if (!b || !canSee(b, guest, key)) {
    return (
      <>
        <Link className="tback" href={`/${lang}/rezervari`}>
          {t.back}
        </Link>
        <div className="tpanel empty">
          <p>{t.notFound}</p>
          <Link className="btn" href={`/${lang}/rezervari`}>
            👤 {t.title}
          </Link>
        </div>
      </>
    );
  }

  const st = await getSettings();
  const sepa = st.sepaIban ? { holder: st.sepaHolder ?? "", iban: st.sepaIban, bank: st.sepaBank ?? "" } : null;
  const mine = !!guest && guest.email === b.email;
  return (
    <>
      <Link className="tback" href={mine ? `/${lang}/rezervari` : `/${lang}`}>
        {mine ? t.back : t.home}
      </Link>
      <h1>
        {t.code} <span className="code">{b.code}</span>
      </h1>
      <TripDetail b={b} today={todayInMoldova()} lang={lang} d={d} sepa={sepa} phone={st.phone ?? ""} keyParam={mine ? "" : key} depositPct={Number(st.depositPct ?? 50)} />
      {!mine && (
        <p className="note center">
          <Link href={`/${lang}/rezervari`}>👤 {t.title} →</Link>
        </p>
      )}
    </>
  );
}
