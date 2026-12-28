"use client";

import { useEffect, useState, type FormEvent } from "react";
import { addDays, todayInMoldova } from "@/lib/dates";
import type { Dict, Locale } from "@/lib/i18n";
import type { PublicProperty, PublicUnit } from "@/lib/data";
import { maxPeople, shortName } from "@/lib/units";
import { openBooking } from "./BookButton";
import { getBusy, rangeFree } from "./busy";

export function SearchBar({ lang, d, units, properties }: { lang: Locale; d: Dict; units: PublicUnit[]; properties: PublicProperty[] }) {
  const [today, setToday] = useState("");
  const [checkIn, setIn] = useState("");
  const [checkOut, setOut] = useState("");
  const [guests, setGuests] = useState(2);
  const [unit, setUnit] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  // Dates depend on the visitor's day, so they are set in the browser, after the page loads.
  useEffect(() => {
    const t = todayInMoldova();
    /* eslint-disable react-hooks/set-state-in-effect */
    setToday(t);
    setIn(addDays(t, 7));
    setOut(addDays(t, 9));
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const maxGuests = Math.max(...units.map(maxPeople));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setMsg("");
    if (!checkIn || !checkOut || checkOut <= checkIn) return;
    if (unit) {
      openBooking({ unit, checkIn, checkOut, guests });
      return;
    }
    setBusy(true);
    try {
      for (const u of [...units].sort((a, b) => maxPeople(a) - maxPeople(b))) {
        // Smallest fitting place first, so a couple is not offered the attic or a family room.
        if (maxPeople(u) < guests) continue;
        if (rangeFree(await getBusy(u.slug, true), checkIn, checkOut)) {
          openBooking({ unit: u.slug, checkIn, checkOut, guests });
          return;
        }
      }
      setMsg(d.booking.noneFree);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="search" onSubmit={submit}>
      <label>
        {d.search.checkIn}
        <input
          type="date"
          required
          min={today}
          value={checkIn}
          onChange={(e) => {
            const v = e.target.value;
            setIn(v);
            if (v && checkOut <= v) setOut(addDays(v, 2));
          }}
        />
      </label>
      <label>
        {d.search.checkOut}
        <input type="date" required min={checkIn ? addDays(checkIn, 1) : today} value={checkOut} onChange={(e) => setOut(e.target.value)} />
      </label>
      <label>
        {d.search.guests}
        <select value={guests} onChange={(e) => setGuests(Number(e.target.value))}>
          {Array.from({ length: Math.min(maxGuests, 20) }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <label>
        {d.search.unit}
        <select value={unit} onChange={(e) => setUnit(e.target.value)}>
          <option value="">{d.search.any}</option>
          {properties.map((p) => (
            <optgroup key={p.slug} label={p.name}>
              {units
                .filter((u) => u.property === p.slug)
                .map((u) => (
                  <option key={u.slug} value={u.slug}>
                    {shortName(u.name[lang])}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
      <button className="btn" type="submit" disabled={busy}>
        {d.search.submit}
      </button>
      {msg && (
        <p className="err" role="status" style={{ gridColumn: "1/-1", margin: 0 }}>
          {msg}
        </p>
      )}
    </form>
  );
}
