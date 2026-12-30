import Link from "next/link";
import { fill, lei, type Dict, type Locale } from "@/lib/i18n";
import { freeCancelUntil, nightsBetween } from "@/lib/dates";
import { longDate, ROUTE_URL } from "@/lib/mail";
import { srcSet } from "@/lib/img";
import { daysUntil, isUpcoming, tripState, tripStep, type TripRow } from "@/lib/trips";

const pluralLocale: Record<Locale, string> = { ro: "ro-RO", ru: "ru-RU", en: "en-GB" };

export function nightsText(n: number, lang: Locale, d: Dict) {
  const p = new Intl.PluralRules(pluralLocale[lang]).select(n);
  return `${n} ${p === "one" ? d.booking.night : p === "few" ? d.booking.nightsFew : d.booking.nights}`;
}

export function whenText(b: TripRow, today: string, d: Dict) {
  const n = daysUntil(b, today);
  if (n === 0) return d.trips.today;
  if (n === 1) return d.trips.tomorrow;
  return fill(d.trips.inDays, { n });
}

export function StatusBadge({ b, today, d }: { b: TripRow; today: string; d: Dict }) {
  const st = tripState(b, today);
  return <span className={`tstatus s-${st}`}>{d.trips.status[st]}</span>;
}

/** One booking in the list: photo, status, dates, what is left to pay. */
export function TripCard({ b, today, lang, d }: { b: TripRow; today: string; lang: Locale; d: Dict }) {
  const left = Math.max(0, b.total - b.amountPaid); // everything still to pay, now or on arrival
  const upcoming = isUpcoming(b, today);
  return (
    <Link className={`tcard${upcoming ? "" : " past"}`} href={`/${lang}/rezervari/${b.code}`} prefetch={false}>
      {/* eslint-disable-next-line @next/next/no-img-element -- photos already come in phone and desktop sizes */}
      <img src={b.cover} srcSet={srcSet(b.cover)} sizes="140px" alt="" loading="lazy" decoding="async" />
      <div className="tc-body">
        <StatusBadge b={b} today={today} d={d} />
        <b className="tc-unit">{b.unit.name[lang]}</b>
        <span className="tc-dates">
          {longDate(b.checkIn, lang)} – {longDate(b.checkOut, lang)}
        </span>
        <span className="tc-meta">
          {upcoming && b.checkIn >= today && <em>{whenText(b, today, d)} · </em>}
          {nightsText(nightsBetween(b.checkIn, b.checkOut), lang, d)} · {b.guests} {d.booking.pers}
          {upcoming && left > 0 && b.status !== "pending" && (
            <>
              {" · "}
              <strong>
                {d.trips.left}: {lei(left, lang)}
              </strong>
            </>
          )}
        </span>
        <span className="tc-open">{d.trips.open} →</span>
      </div>
    </Link>
  );
}

/** The four steps: request sent → confirmed → paid → the trip. */
export function TripSteps({ b, today, d }: { b: TripRow; today: string; d: Dict }) {
  const st = tripState(b, today);
  if (st === "cancelled" || st === "refused") return null;
  const at = st === "done" ? 4 : tripStep(b, today);
  const steps = b.payMethod === "arrival" ? d.trips.steps.filter((_, i) => i !== 2) : d.trips.steps;
  const pos = b.payMethod === "arrival" && at >= 2 ? at - 1 : at;
  return (
    <ol className="tsteps" aria-label={d.trips.status[st]}>
      {steps.map((label, i) => (
        <li key={label} className={i < pos ? "done" : i === pos ? "now" : ""} aria-current={i === pos ? "step" : undefined}>
          <span className="dot">{i < pos ? "✓" : i + 1}</span>
          <span className="lbl">{label}</span>
        </li>
      ))}
    </ol>
  );
}

/** Everything about one booking, for the guest. */
export function TripDetail({ b, today, lang, d, sepa, phone, keyParam }: {
  b: TripRow;
  today: string;
  lang: Locale;
  d: Dict;
  sepa: { holder: string; iban: string; bank: string } | null;
  phone: string;
  keyParam: string;
}) {
  const t = d.trips;
  const st = tripState(b, today);
  const left = Math.max(0, b.total - b.amountPaid); // everything still to pay, now or on arrival
  const live = st === "pending" || st === "confirmed" || st === "paid";
  const n = nightsBetween(b.checkIn, b.checkOut);
  return (
    <>
      <section className={`tbox s-${st}`}>
        <div className="tbox-top">
          <StatusBadge b={b} today={today} d={d} />
          {live && b.checkIn >= today && <span className="tcount">{whenText(b, today, d)}</span>}
        </div>
        <p>{t.statusText[st]}</p>
        <TripSteps b={b} today={today} d={d} />
      </section>

      <section className="tpanel">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="tphoto" src={b.cover} srcSet={srcSet(b.cover)} sizes="(max-width:760px) 100vw, 720px" alt={b.unit.name[lang]} decoding="async" />
        <dl className="trows">
          <div>
            <dt>{t.where}</dt>
            <dd>
              {b.unit.name[lang]}
              {b.quantity > 1 ? ` × ${b.quantity}` : ""}
            </dd>
          </div>
          <div>
            <dt>{t.when}</dt>
            <dd>
              {longDate(b.checkIn, lang)} – {longDate(b.checkOut, lang)}
              <small>{nightsText(n, lang, d)}</small>
            </dd>
          </div>
          <div>
            <dt>{t.guests}</dt>
            <dd>{b.guests}</dd>
          </div>
          {b.extras.length > 0 && (
            <div>
              <dt>{t.extras}</dt>
              <dd>{b.extras.map((x) => x.name).join(", ")}</dd>
            </div>
          )}
          <div>
            <dt>{t.code}</dt>
            <dd>
              <code>{b.code}</code>
            </dd>
          </div>
        </dl>
      </section>

      {st !== "refused" && st !== "cancelled" && (
        <section className="tpanel">
          <h2>{t.payTitle}</h2>
          <dl className="trows">
            <div>
              <dt>{t.total}</dt>
              <dd>{lei(b.total, lang)}</dd>
            </div>
            {b.amountPaid > 0 && (
              <div>
                <dt>{t.paid}</dt>
                <dd className="ok">{lei(b.amountPaid, lang)}</dd>
              </div>
            )}
            {left > 0 && st !== "done" && (
              <div>
                <dt>{t.left}</dt>
                <dd className="due">{lei(left, lang)}</dd>
              </div>
            )}
          </dl>
          {left > 0 && live && b.payMethod === "sepa" && sepa && (
            <div className="sepa">
              <b>{t.sepaTitle}</b>
              <br />
              {sepa.holder}
              <br />
              IBAN: <code>{sepa.iban}</code>
              <br />
              {sepa.bank}
              <br />
              {t.reference}: <code>{b.code}</code>
            </div>
          )}
          {left > 0 && live && b.payMethod === "arrival" && <p className="note">{t.arrivalPay}</p>}
          {live && b.checkIn > today && (
            <p className="note cancelnote">
              {freeCancelUntil(b.checkIn) >= today
                ? fill(d.booking.cancelFree, { date: longDate(freeCancelUntil(b.checkIn), lang) })
                : d.booking.cancelLate}
            </p>
          )}
        </section>
      )}

      {live && (
        <div className="tactions">
          <a className="btn" href={`/api/guest/ics/${b.code}${keyParam ? `?k=${keyParam}` : ""}`}>
            📅 {t.addCal}
          </a>
          <a className="btn ghost" href={ROUTE_URL} target="_blank" rel="noopener">
            🧭 {t.route}
          </a>
          {phone && (
            <a className="btn ghost" href={`tel:${phone.replace(/\s/g, "")}`}>
              📞 {t.call}: {phone}
            </a>
          )}
        </div>
      )}
      {!live && phone && (
        <div className="tactions">
          <a className="btn ghost" href={`tel:${phone.replace(/\s/g, "")}`}>
            📞 {t.call}: {phone}
          </a>
        </div>
      )}
    </>
  );
}
