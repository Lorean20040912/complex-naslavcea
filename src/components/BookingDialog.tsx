"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { addDays, nightsBetween, parseDay, todayInMoldova } from "@/lib/dates";
import { amountDue, extraFits, isWinter, quote, quoteMany, splitGuests } from "@/lib/pricing";
import { fill, lei, type Dict, type Locale } from "@/lib/i18n";
import type { SiteData } from "@/lib/data";
import { maxPeople, perWord, shortName } from "@/lib/units";
import type { OpenBooking } from "./BookButton";
import { getBusy, rangeFree } from "./busy";
import { BookingPolicy } from "./BookingPolicy";

type Method = "card" | "sepa" | "arrival";
type Done = { code: string; amountDue: number; link?: string; sepa: { holder: string; iban: string; bank: string; reference: string } | null };

const monthStart = (day: string) => day.slice(0, 8) + "01";
const shiftMonth = (m: string, n: number) => {
  const d = parseDay(m);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1)).toISOString().slice(0, 10);
};

/** 1 noapte / 2 nopți; 1 ночь / 2 ночи / 5 ночей; 1 night / 2 nights. */
function nightWord(n: number, lang: Locale, t: Dict["booking"]) {
  const cat = new Intl.PluralRules(lang).select(n);
  return cat === "one" ? t.night : cat === "few" ? t.nightsFew : t.nights;
}

export function BookingDialog({ lang, d, data }: { lang: Locale; d: Dict; data: SiteData }) {
  const t = d.booking;
  const dlg = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(1);
  const [unitSlug, setUnitSlug] = useState(data.units[0]?.slug ?? "");
  // More rooms of the same guesthouse booked together with `unitSlug` (ticked one by one, or the whole guesthouse).
  const [more, setMore] = useState<string[]>([]);
  const [checkIn, setIn] = useState<string | null>(null);
  const [checkOut, setOut] = useState<string | null>(null);
  const [month, setMonth] = useState("");
  const [today, setToday] = useState("");
  const [guests, setGuests] = useState(2);
  const [quantity, setQuantity] = useState(1);
  const [chosen, setChosen] = useState<string[]>([]);
  const [form, setForm] = useState({ name: "", phone: "", email: "", message: "", website: "" });
  const [method, setMethod] = useState<Method>(data.cardEnabled ? "card" : "arrival");
  const [part, setPart] = useState<"deposit" | "full">("deposit");
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<Done | null>(null);

  const unit = data.units.find((u) => u.slug === unitSlug) ?? data.units[0];
  const rooms = [unit, ...more.map((x) => data.units.find((u) => u.slug === x)!).filter(Boolean)];
  const multi = rooms.length > 1;
  const maxGuests = multi ? rooms.reduce((a, u) => a + u.capacity, 0) : unit.kind === "camping" ? unit.capacity * quantity : maxPeople(unit);
  const minGuests = multi ? rooms.length : unit.minGuests;
  const label = multi
    ? `${data.properties.find((p) => p.slug === unit.property)?.name ?? ""} · ${rooms.map((u) => shortName(u.name[lang])).join(", ")}`
    : unit.name[lang];
  const extras = data.extras.filter((x) => extraFits(x.slug, unit));
  const [propSlug, setPropSlug] = useState(unit.property);
  const propUnits = data.units.filter((u) => u.property === propSlug);
  const propRooms = propUnits.filter((u) => u.kind === "house");
  const nights = checkIn && checkOut ? nightsBetween(checkIn, checkOut) : 0;
  const q = useMemo(
    () => {
      if (!checkIn || !checkOut) return null;
      if (!multi) return quote(unit, data.seasons, checkIn, checkOut, guests, quantity, data.extras, chosen);
      const split = splitGuests(rooms.map((u) => u.capacity), Math.max(minGuests, Math.min(guests, maxGuests)));
      return split ? quoteMany(rooms, data.seasons, checkIn, checkOut, split, data.extras, chosen).total : null;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [unit, more, data, checkIn, checkOut, guests, quantity, chosen],
  );
  const due = q ? amountDue(q.total, method, part, data.depositPct) : 0;

  /** The nights taken in any of the chosen rooms. */
  async function loadBusy(slugs: string | string[], fresh = false) {
    const list = await Promise.all((Array.isArray(slugs) ? slugs : [slugs]).map((x) => getBusy(x, fresh)));
    const b = new Set(list.flatMap((x) => [...x]));
    setBusy(b);
    return b;
  }

  // Opened from any "Book" button or from the search bar.
  useEffect(() => {
    const onOpen = async (e: Event) => {
      const o = (e as CustomEvent<OpenBooking>).detail ?? {};
      const tday = todayInMoldova();
      const first = data.units.find((u) => u.property === o.property) ?? data.units[0];
      const slug = o.unit && data.units.some((u) => u.slug === o.unit) ? o.unit : first.slug;
      const u = data.units.find((x) => x.slug === slug)!;
      setToday(tday);
      setStep(1);
      setDone(null);
      setNote("");
      setUnitSlug(slug);
      // Several rooms of the same guesthouse (for example the whole guesthouse, chosen in the search bar).
      const extra = (o.units ?? []).filter((x) => x !== slug && data.units.some((v) => v.slug === x && v.kind === "house" && v.property === u.property));
      setMore(u.kind === "house" ? extra : []);
      setPropSlug(u.property);
      setQuantity(1);
      const all = [u, ...(u.kind === "house" ? extra : []).map((x) => data.units.find((v) => v.slug === x)!)];
      const cap = all.length > 1 ? all.reduce((a, v) => a + v.capacity, 0) : maxPeople(u);
      setGuests(Math.max(all.length > 1 ? all.length : u.minGuests, Math.min(o.guests ?? 2, cap)));
      setChosen((o.extras ?? []).filter((x) => data.extras.some((e) => e.slug === x)));
      setIn(o.checkIn ?? null);
      setOut(o.checkOut ?? null);
      setMonth(monthStart(o.checkIn ?? tday));
      dlg.current?.showModal();
      // show the chosen guesthouse in the row of names, even when it is far to the right on a phone
      requestAnimationFrame(() => dlg.current?.querySelector(".ptabs [aria-pressed=true]")?.scrollIntoView({ block: "nearest", inline: "center" }));
      const b = await loadBusy(all.map((v) => v.slug), true);
      if (o.checkIn && o.checkOut && !rangeFree(b, o.checkIn, o.checkOut)) {
        setIn(null);
        setOut(null);
        setNote(t.notFree);
      }
    };
    window.addEventListener("booking:open", onOpen);
    return () => window.removeEventListener("booking:open", onOpen);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  /** Chooses the rooms: one, several of the same guesthouse, or all of them. */
  async function pickRooms(slugs: string[]) {
    const [first, ...rest] = slugs;
    const us = slugs.map((x) => data.units.find((u) => u.slug === x)!);
    setUnitSlug(first);
    setMore(rest);
    setPropSlug(us[0].property);
    setQuantity(1);
    const max = us.length > 1 ? us.reduce((a, u) => a + u.capacity, 0) : maxPeople(us[0]);
    const min = us.length > 1 ? us.length : us[0].minGuests;
    setGuests((g) => Math.max(min, Math.min(g, max)));
    const b = await loadBusy(slugs);
    if (checkIn && checkOut && !rangeFree(b, checkIn, checkOut)) {
      setIn(null);
      setOut(null);
      setNote(t.notFree);
    }
  }
  const pickUnit = (slug: string) => pickRooms([slug]);
  /** A room's tick: rooms of one guesthouse add up; a tent place or the attic is chosen on its own. */
  function toggleRoom(slug: string) {
    const u = data.units.find((x) => x.slug === slug)!;
    const sel = [unit.slug, ...more];
    if (u.kind !== "house" || unit.kind !== "house" || u.property !== unit.property) return pickRooms([slug]);
    if (sel.includes(slug)) return sel.length > 1 ? pickRooms(sel.filter((x) => x !== slug)) : undefined;
    return pickRooms(propRooms.map((r) => r.slug).filter((x) => sel.includes(x) || x === slug));
  }

  function pickDay(day: string) {
    setNote("");
    if (!checkIn || checkOut || day <= checkIn) {
      if (busy.has(day)) return;
      setIn(day);
      setOut(null);
      return;
    }
    if (rangeFree(busy, checkIn, day)) setOut(day);
    else {
      setNote(t.busyDates);
      setIn(busy.has(day) ? null : day);
      setOut(null);
    }
  }

  async function send() {
    if (!checkIn || !checkOut) return;
    setSending(true);
    setNote("");
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          unit: unit.slug,
          units: multi ? rooms.map((u) => u.slug) : undefined,
          checkIn,
          checkOut,
          guests: Math.max(minGuests, Math.min(guests, maxGuests)),
          quantity,
          extras: chosen.filter((x) => extraFits(x, unit)),
          ...form,
          email: form.email.trim(),
          payMethod: method,
          payPart: part,
          lang,
        }),
      });
      const j = await res.json().catch(() => ({}));
      if (res.status === 409) {
        await loadBusy(rooms.map((u) => u.slug), true);
        setIn(null);
        setOut(null);
        setStep(1);
        setNote(t.notFree);
        return;
      }
      if (!res.ok) {
        setNote(t.error);
        return;
      }
      setDone(j as Done);
      setStep(5);
      rooms.forEach((u) => getBusy(u.slug, true));
    } catch {
      setNote(t.error);
    } finally {
      setSending(false);
    }
  }

  const longDay = (day: string) => {
    const x = parseDay(day);
    return `${x.getUTCDate()} ${t.months[x.getUTCMonth()]} ${x.getUTCFullYear()}`;
  };
  const fmt = (day: string) => {
    const x = parseDay(day);
    return `${x.getUTCDate()} ${t.months[x.getUTCMonth()].slice(0, 3)}`;
  };

  const summary = () =>
    !q ? (
      <div className="sum">
        <div>{t.pickDates}</div>
      </div>
    ) : (
      <div className="sum">
        <div>
          <span>
            {label}
            {unit.kind === "camping" && quantity > 1 ? ` × ${quantity}` : ""} · {fmt(checkIn!)} – {fmt(checkOut!)}
          </span>
          <span>
            {nights} {nightWord(nights, lang, t)}
          </span>
        </div>
        <div>
          <span>
            {t.lodging}
            {unit.breakfastIncluded ? ` (${t.breakfast})` : ""}
          </span>
          <span>{lei(q.lodging, lang)}</span>
        </div>
        {q.extrasTotal > 0 && (
          <div>
            <span>{t.extras}</span>
            <span>{lei(q.extrasTotal, lang)}</span>
          </div>
        )}
        <div className="t">
          <span>{t.total}</span>
          <span>{lei(q.total, lang)}</span>
        </div>
      </div>
    );

  const calendar = () => {
    if (!month) return null;
    const first = parseDay(month);
    const startPad = (first.getUTCDay() + 6) % 7;
    const days = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    const cells = [];
    for (let i = 0; i < startPad; i++) cells.push(<span key={"p" + i} />);
    for (let n = 1; n <= days; n++) {
      const day = addDays(month, n - 1);
      const past = day < today;
      const isBusy = busy.has(day);
      const canBeCheckout = !!checkIn && !checkOut && day > checkIn;
      let cls = "";
      if (day === checkIn || day === checkOut) cls = "sel";
      else if (checkIn && checkOut && day > checkIn && day < checkOut) cls = "rng";
      else if (isBusy) cls = "bk";
      cells.push(
        <button
          type="button"
          key={day}
          className={cls}
          disabled={past || (isBusy && !canBeCheckout)}
          aria-label={`${n} ${t.months[first.getUTCMonth()]}${isBusy ? ", " + t.busy : ""}`}
          aria-pressed={cls === "sel"}
          onClick={() => pickDay(day)}
        >
          {n}
        </button>,
      );
    }
    const name = t.months[first.getUTCMonth()];
    return (
      <>
        <div className="calh">
          <button type="button" aria-label={t.prevMonth} disabled={month <= monthStart(today)} onClick={() => setMonth(shiftMonth(month, -1))}>
            ‹
          </button>
          <b>
            {name[0].toUpperCase() + name.slice(1)} {first.getUTCFullYear()}
          </b>
          <button type="button" aria-label={t.nextMonth} onClick={() => setMonth(shiftMonth(month, 1))}>
            ›
          </button>
        </div>
        <div className="cal">
          {t.weekdays.map((w) => (
            <span key={w} className="w">
              {w}
            </span>
          ))}
          {cells}
        </div>
        <div className="legend">
          <span>
            <i style={{ background: "var(--bg2)" }} />
            {t.free}
          </span>
          <span>
            <i style={{ background: "repeating-linear-gradient(135deg,#f1d9d9 0 3px,#e6c3c3 3px 6px)" }} />
            {t.busy}
          </span>
          <span>
            <i style={{ background: "var(--red)" }} />
            {t.chosen}
          </span>
        </div>
      </>
    );
  };

  const price = (u: (typeof data.units)[number]) =>
    `${lei(isWinter(checkIn ?? todayInMoldova(), data.seasons) ? u.priceWinter : u.priceSummer, lang)} ${perWord(u, d)}`;

  let body: React.ReactNode = null;
  let foot: React.ReactNode = null;

  if (step === 1) {
    body = (
      <>
        <div className="ptabs" role="group" aria-label={t.pickHouse}>
          {data.properties.map((p) => (
            <button type="button" key={p.slug} aria-pressed={p.slug === propSlug} onClick={() => pickUnit(data.units.find((u) => u.property === p.slug)!.slug)}>
              {p.name}
            </button>
          ))}
        </div>
        {propRooms.length > 1 && (
          <div className="whole">
            <span>{t.manyRooms}</span>
            <button
              type="button"
              aria-pressed={propRooms.every((r) => rooms.some((x) => x.slug === r.slug))}
              onClick={() =>
                propRooms.every((r) => rooms.some((x) => x.slug === r.slug)) ? pickRooms([propRooms[0].slug]) : pickRooms(propRooms.map((r) => r.slug))
              }
            >
              {t.wholeHouse} ({propRooms.length} {t.roomsWord}, {t.upTo} {propRooms.reduce((a, r) => a + r.capacity, 0)} {t.pers})
            </button>
          </div>
        )}
        <div className="opts">
          {propUnits.map((u) => (
            <button
              type="button"
              key={u.slug}
              className={`opt${u.kind === "house" && propRooms.length > 1 ? " tick" : ""}`}
              aria-pressed={rooms.some((x) => x.slug === u.slug)}
              onClick={() => toggleRoom(u.slug)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {u.photos[0] && <img src={u.photos[0].src} alt="" />}
              <div>
                <b>{shortName(u.name[lang])}</b>
                <br />
                <span>
                  {t.upTo} {maxPeople(u)} {t.pers} · {price(u)}
                </span>
              </div>
            </button>
          ))}
        </div>
        {calendar()}
        {summary()}
      </>
    );
    foot = (
      <>
        <span />
        <button className="btn" disabled={!nights} style={nights ? undefined : { opacity: 0.5 }} onClick={() => setStep(2)}>
          {t.next}
        </button>
      </>
    );
  }

  if (step === 2) {
    body = (
      <>
        {unit.kind === "camping" && unit.stock > 1 && (
          <div className="fld">
            <span>
              {t.tents} ({t.max} {unit.stock})
            </span>
            <div className="qty">
              <button type="button" aria-label="−" onClick={() => setQuantity(Math.max(1, quantity - 1))}>
                −
              </button>
              <strong>{quantity}</strong>
              <button type="button" aria-label="+" onClick={() => setQuantity(Math.min(unit.stock, quantity + 1))}>
                +
              </button>
            </div>
          </div>
        )}
        <div className="fld">
          <label htmlFor="bG">
            {t.guests} ({t.max} {maxGuests})
          </label>
          <select id="bG" value={Math.max(minGuests, Math.min(guests, maxGuests))} onChange={(e) => setGuests(Number(e.target.value))}>
            {Array.from({ length: maxGuests - minGuests + 1 }, (_, i) => minGuests + i).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        {extras.length > 0 && <p style={{ fontWeight: 800, marginBottom: 8 }}>{t.addToStay}</p>}
        {extras.map((x) => (
          <label className="chk" key={x.slug}>
            <input
              type="checkbox"
              checked={chosen.includes(x.slug)}
              onChange={(e) => setChosen(e.target.checked ? [...chosen, x.slug] : chosen.filter((c) => c !== x.slug))}
            />
            <span>
              {x.name[lang]}
              <br />
              <small className="note">
                {lei(x.price, lang)} / {d.mult[x.mult]}
              </small>
            </span>
          </label>
        ))}
        {summary()}
      </>
    );
    foot = (
      <>
        <button className="btn ghost" onClick={() => setStep(1)}>
          {t.back}
        </button>
        <button
          className="btn"
          onClick={() => {
            setGuests(Math.max(minGuests, Math.min(guests, maxGuests)));
            setStep(3);
          }}
        >
          {t.next}
        </button>
      </>
    );
  }

  if (step === 3) {
    const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });
    body = (
      <>
        <div className="row2">
          <div className="fld">
            <label htmlFor="bN">{t.name}</label>
            <input id="bN" autoComplete="name" value={form.name} onChange={set("name")} required />
          </div>
          <div className="fld">
            <label htmlFor="bP">{t.phone}</label>
            <input id="bP" type="tel" autoComplete="tel" placeholder="+373 …" value={form.phone} onChange={set("phone")} required />
          </div>
        </div>
        <div className="fld">
          <label htmlFor="bE">{t.email}</label>
          <input id="bE" type="email" autoComplete="email" inputMode="email" value={form.email} onChange={set("email")} />
        </div>
        <div className="fld">
          <label htmlFor="bM">{t.message}</label>
          <textarea id="bM" rows={3} placeholder={t.messagePh} value={form.message} onChange={set("message")} />
        </div>
        <div className="hp" aria-hidden="true">
          <input tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} />
        </div>
      </>
    );
    foot = (
      <>
        <button className="btn ghost" onClick={() => setStep(2)}>
          {t.back}
        </button>
        <button
          className="btn"
          onClick={() => {
            if (form.name.trim().length < 2 || form.phone.trim().length < 6 || (form.email.trim() !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))) {
              setNote(t.needNamePhone);
              return;
            }
            setNote("");
            setStep(4);
          }}
        >
          {t.toPay}
        </button>
      </>
    );
  }

  if (step === 4) {
    const methods: [Method, string, string][] = [
      ...(data.cardEnabled ? ([["card", t.card, t.cardText]] as [Method, string, string][]) : []),
      ...(data.sepaEnabled ? ([["sepa", t.sepa, t.sepaText]] as [Method, string, string][]) : []),
      ["arrival", t.arrival, t.arrivalText],
    ];
    body = (
      <>
        {method !== "arrival" && (
          <div className="seg" role="radiogroup" aria-label={t.payNow}>
            <label>
              <input type="radio" name="part" checked={part === "deposit"} onChange={() => setPart("deposit")} />
              {t.deposit} {data.depositPct}%
            </label>
            <label>
              <input type="radio" name="part" checked={part === "full"} onChange={() => setPart("full")} />
              {t.full}
            </label>
          </div>
        )}
        <div className="pay">
          {methods.map(([m, title, text]) => (
            <label key={m}>
              <input type="radio" name="pay" checked={method === m} onChange={() => setMethod(m)} />
              <b>{title}</b>
              <span>{text}</span>
            </label>
          ))}
        </div>
        {summary()}
        {checkIn && <BookingPolicy checkIn={checkIn} today={todayInMoldova()} pct={data.depositPct} d={d} date={longDay} />}
        {method !== "arrival" && (
          <div className="sum" style={{ marginTop: 10 }}>
            <div className="t" style={{ border: 0, padding: 0, margin: 0 }}>
              <span>{t.dueNow}</span>
              <span>{lei(due, lang)}</span>
            </div>
          </div>
        )}
      </>
    );
    foot = (
      <>
        <button className="btn ghost" onClick={() => setStep(3)} disabled={sending}>
          {t.back}
        </button>
        <button className="btn" onClick={send} disabled={sending}>
          {sending ? t.sending : method === "sepa" ? t.sendSepa : method === "card" ? `${t.pay} ${lei(due, lang)}` : t.sendBooking}
        </button>
      </>
    );
  }

  if (step === 5 && done) {
    body = (
      <div className="ok">
        <div className="seal">✓</div>
        <h3>
          {t.thanks}
          {form.name.trim() ? `, ${form.name.trim().split(/\s+/)[0]}` : ""}!
        </h3>
        <p>{fill(t.codeLine, { code: done.code, unit: label, from: fmt(checkIn!), to: fmt(checkOut!) })}</p>
        {done.sepa && (
          <div className="sepa">
            {fill(t.sepaLine, { amount: lei(done.amountDue, lang) })}
            <br />
            {done.sepa.holder}
            <br />
            IBAN: <code>{done.sepa.iban}</code>
            <br />
            {done.sepa.bank}
            <br />
            <code>{done.sepa.reference}</code>
          </div>
        )}
        <p className="note">{t.pendingLine}</p>
        {done.link && (
          <p>
            <a className="btn" href={done.link}>
              👤 {d.trips.open}
            </a>
          </p>
        )}
        {form.email.trim() && <p className="note">✉️ {fill(d.trips.mailedTo, { email: form.email.trim() })}</p>}
        <p className="note">
          <a href={`tel:${data.phone.replace(/\s/g, "")}`}>{data.phone}</a>
        </p>
      </div>
    );
    foot = (
      <>
        <span />
        <button className="btn ghost" onClick={() => dlg.current?.close()}>
          {t.close}
        </button>
      </>
    );
  }

  return (
    <dialog ref={dlg} aria-labelledby="bkT">
      <div className="dh">
        <h3 id="bkT">{step > 4 ? t.done : `${step}. ${t.steps[step - 1]}`}</h3>
        <button type="button" className="x" aria-label={t.close} onClick={() => dlg.current?.close()}>
          ✕
        </button>
      </div>
      <div className="steps">
        {t.steps.map((s, i) => (
          <i key={s} className={i < step ? "on" : ""} />
        ))}
      </div>
      <div className="db">
        {body}
        {note && (
          <p className="err" role="alert">
            {note}
          </p>
        )}
      </div>
      <div className="df">{foot}</div>
    </dialog>
  );
}
