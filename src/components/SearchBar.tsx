"use client";

import { useEffect, useState, type FormEvent } from "react";
import { addDays, todayInMoldova } from "@/lib/dates";
import type { Dict, Locale } from "@/lib/i18n";
import type { PublicProperty, PublicUnit } from "@/lib/data";
import { maxPeople, shortName } from "@/lib/units";
import { openBooking } from "./BookButton";
import { getBusy, rangeFree } from "./busy";

const OUTDOOR: Record<Locale, string> = { ro: "Corturi, foișor, casă pe roți", ru: "Палатки, беседка, автодом", en: "Tents, gazebo, camper van" };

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

  // Rooms of one guesthouse can be taken together, so a group may be as big as the largest guesthouse.
  const roomsOf = (p: string) => units.filter((u) => u.property === p && u.kind === "house");
  const maxGuests = Math.max(...units.map(maxPeople), ...properties.map((p) => roomsOf(p.slug).reduce((a, u) => a + u.capacity, 0)));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setMsg("");
    if (!checkIn || !checkOut || checkOut <= checkIn) return;
    if (unit.startsWith("all:")) {
      const rooms = roomsOf(unit.slice(4)).map((u) => u.slug);
      openBooking({ unit: rooms[0], units: rooms, checkIn, checkOut, guests });
      return;
    }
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
      // Too many for one room: free rooms of one guesthouse together, the biggest first.
      for (const p of properties) {
        const free: typeof units = [];
        for (const u of roomsOf(p.slug)) if (rangeFree(await getBusy(u.slug, true), checkIn, checkOut)) free.push(u);
        free.sort((a, b) => b.capacity - a.capacity);
        const pick: typeof units = [];
        for (const u of free) if (pick.reduce((a, x) => a + x.capacity, 0) < guests) pick.push(u);
        if (pick.length > 1 && pick.reduce((a, x) => a + x.capacity, 0) >= guests) {
          const order = roomsOf(p.slug).filter((u) => pick.includes(u)).map((u) => u.slug);
          openBooking({ unit: order[0], units: order, checkIn, checkOut, guests });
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
              {roomsOf(p.slug).length > 1 && (
                <option value={`all:${p.slug}`}>
                  {d.booking.wholeHouse} ({roomsOf(p.slug).length} {d.booking.roomsWord})
                </option>
              )}
              {units
                .filter((u) => u.property === p.slug && u.kind !== "camping")
                .map((u) => (
                  <option key={u.slug} value={u.slug}>
                    {shortName(u.name[lang])}
                  </option>
                ))}
            </optgroup>
          ))}
          {units.some((u) => u.kind === "camping") && (
            <optgroup label={OUTDOOR[lang]}>
              {units
                .filter((u) => u.kind === "camping")
                .map((u) => (
                  <option key={u.slug} value={u.slug}>
                    {shortName(u.name[lang])}
                  </option>
                ))}
            </optgroup>
          )}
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
