import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { fill, getDict, hasLocale, type Dict, type Locale } from "@/lib/i18n";
import { currentGuest, providers } from "@/lib/guest";
import { tripsFor, isUpcoming } from "@/lib/trips";
import { todayInMoldova } from "@/lib/dates";
import { Header } from "@/components/Header";
import { TripCard } from "@/components/trips/TripViews";
import { TripsFooter } from "@/components/trips/TripsFooter";

export async function generateMetadata({ params }: PageProps<"/[lang]/rezervari">): Promise<Metadata> {
  const { lang } = await params;
  return hasLocale(lang) ? { title: `${getDict(lang).trips.title} · ${getDict(lang).brand}`, robots: { index: false } } : {};
}

export default async function TripsPage({ params, searchParams }: PageProps<"/[lang]/rezervari">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = getDict(lang);
  return (
    <>
      <Header lang={lang} d={d} home={false} over={false} />
      <main className="trips">
        <h1>{d.trips.title}</h1>
        <p className="lead">{d.trips.intro}</p>
        <Suspense fallback={<div className="tpanel skeleton" />}>
          <Body lang={lang} d={d} searchParams={searchParams} />
        </Suspense>
      </main>
      <TripsFooter d={d} lang={lang} />
    </>
  );
}

async function Body({ lang, d, searchParams }: { lang: Locale; d: Dict; searchParams: PageProps<"/[lang]/rezervari">["searchParams"] }) {
  await connection();
  const t = d.trips;
  const guest = await currentGuest();
  const m = (await searchParams).m;

  if (!guest) {
    const sentTo = (await cookies()).get("bds_sent")?.value;
    const p = providers();
    const msg =
      m === "sent" ? { ok: true, text: fill(t.linkSent, { email: sentTo ? decodeURIComponent(sentTo) : "" }) }
      : m === "bad" ? { ok: false, text: t.badLink }
      : m === "many" ? { ok: false, text: t.tooMany }
      : m === "email" ? { ok: false, text: t.badEmail }
      : m === "fail" ? { ok: false, text: t.signInFailed }
      : null;
    return (
      <>
        <section className="tpanel signin">
          <h2>{t.signInTitle}</h2>
          {msg && (
            <p className={`tmsg ${msg.ok ? "ok" : "err"}`} role="status">
              {msg.ok ? "✉️ " : "⚠️ "}
              {msg.text}
            </p>
          )}
          {(p.google || p.facebook) && (
            <div className="oauth">
              {p.google && (
                <a className="obtn google" href={`/api/guest/google?l=${lang}`}>
                  <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
                    <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.8 6C12.4 13.7 17.7 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4 7.1-10 7.1-17.5z" />
                    <path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.8-6z" />
                    <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.8 6C6.6 42.6 14.6 48 24 48z" />
                  </svg>
                  {t.google}
                </a>
              )}
              {p.facebook && (
                <a className="obtn facebook" href={`/api/guest/facebook?l=${lang}`}>
                  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#fff" d="M13.5 22v-8h2.7l.4-3.2h-3.1V8.8c0-.9.3-1.5 1.6-1.5h1.7V4.4c-.3 0-1.3-.1-2.5-.1-2.5 0-4.1 1.5-4.1 4.2v2.3H7.4V14h2.8v8h3.3z" />
                  </svg>
                  {t.facebook}
                </a>
              )}
              <div className="or">
                <span>{t.or}</span>
              </div>
            </div>
          )}
          <form className="lform" method="post" action="/api/guest/link">
            <input type="hidden" name="lang" value={lang} />
            <label htmlFor="ge">{t.emailLabel}</label>
            <input id="ge" name="email" type="email" inputMode="email" autoComplete="email" required placeholder="nume@exemplu.com" />
            <button className="btn" type="submit">
              {t.sendLink}
            </button>
            <p className="note">{t.linkHint}</p>
          </form>
        </section>
        <aside className="noacc">
          <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
            <rect x="3" y="5.5" width="18" height="13" fill="none" stroke="currentColor" strokeWidth="1.2" />
            <path d="M3.5 6.5l8.5 6.5 8.5-6.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
          </svg>
          <p>{t.noAccount}</p>
        </aside>
      </>
    );
  }

  const today = todayInMoldova();
  const all = await tripsFor(guest.email);
  const next = all.filter((b) => isUpcoming(b, today)).sort((a, z) => (a.checkIn < z.checkIn ? -1 : 1));
  const past = all.filter((b) => !isUpcoming(b, today));
  return (
    <>
      <div className="whoami">
        <span>
          {guest.provider === "google" ? "🟢 " : guest.provider === "facebook" ? "🔵 " : "✉️ "}
          {fill(t.signedAs, { email: guest.email })}
        </span>
        <form method="post" action="/api/guest/logout">
          <input type="hidden" name="lang" value={lang} />
          <button className="linkbtn" type="submit">
            {t.signOut}
          </button>
        </form>
      </div>

      <h2 className="th">{t.upcoming}</h2>
      {next.length ? (
        <div className="tlist">
          {next.map((b) => (
            <TripCard key={b.id} b={b} today={today} lang={lang} d={d} />
          ))}
        </div>
      ) : (
        <div className="tpanel empty">
          <p>{t.none}</p>
          <a className="btn" href={`/${lang}#cauta`}>
            {t.bookNow}
          </a>
        </div>
      )}

      {past.length > 0 && (
        <>
          <h2 className="th">{t.past}</h2>
          <div className="tlist">
            {past.map((b) => (
              <TripCard key={b.id} b={b} today={today} lang={lang} d={d} />
            ))}
          </div>
        </>
      )}
    </>
  );
}
