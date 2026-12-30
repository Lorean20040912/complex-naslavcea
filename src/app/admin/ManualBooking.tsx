"use client";

import { useState } from "react";
import type { AdminData, Op } from "@/lib/admin";
import { addDays, nightsBetween } from "@/lib/dates";
import { quote, quoteMany, splitGuests } from "@/lib/pricing";
import { houseName, shortName } from "@/lib/units";
import { SOURCES, type Source } from "@/lib/sources";

const lei = (n: number) => `${n.toLocaleString("ro-RO")} lei`;
const OTHER = "Corturi, foișor, casă pe roți";

/**
 * A stay agreed by phone: the host ticks the rooms, writes the days, who comes and the price they agreed on
 * (it may differ from the site's). It is saved as confirmed, takes the days off the site, and shows with the other bookings.
 */
export function ManualBooking({
  data,
  back,
  working,
  save,
  preset,
}: {
  data: AdminData;
  back: React.ReactNode;
  working: boolean;
  save: (op: Op) => Promise<boolean>;
  /** Room and days already chosen in the calendar. */
  preset?: { unitIds: number[]; checkIn: string; checkOut: string } | null;
}) {
  const units = data.units.filter((u) => u.active);
  const groups = [...new Set(units.map((u) => houseName(u.name) || OTHER))].sort((a, b) => Number(a === OTHER) - Number(b === OTHER));
  const first = preset && units.find((u) => u.id === preset.unitIds[0]);
  const [house, setHouse] = useState(first ? houseName(first.name) || OTHER : (groups[0] ?? ""));
  const [ids, setIds] = useState<number[]>(preset?.unitIds ?? []);
  const [from, setFrom] = useState(preset?.checkIn ?? data.today);
  const [to, setTo] = useState(preset?.checkOut ?? addDays(data.today, 1));
  const [guests, setGuests] = useState("2");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [source, setSource] = useState<Source>("telefon");
  const [total, setTotal] = useState("");
  const [paid, setPaid] = useState("");
  const [err, setErr] = useState("");

  const inHouse = units.filter((u) => (houseName(u.name) || OTHER) === house);
  const chosen = units.filter((u) => ids.includes(u.id));
  const nights = to > from ? nightsBetween(from, to) : 0;
  const g = Math.max(1, Number(guests) || 1);

  // What the site would ask for the same stay, as a guide for the price agreed by phone.
  let sitePrice: number | null = null;
  if (nights && chosen.length) {
    const seasons = { winterStart: data.settings.winterStart ?? "11-01", winterEnd: data.settings.winterEnd ?? "03-31" };
    if (chosen.length === 1) {
      const u = chosen[0];
      sitePrice = quote(u, seasons, from, to, g, u.kind === "dorm" ? Math.min(g, u.stock) : 1, [], []).total;
    } else {
      const split = splitGuests(chosen.map((u) => u.capacity), g);
      if (split) sitePrice = quoteMany(chosen, seasons, from, to, split, [], []).total.total;
    }
  }

  const toggle = (id: number) => {
    const u = units.find((x) => x.id === id)!;
    // Rooms of one guesthouse add up; a tent place, the foișor or the attic goes on its own.
    if (u.kind !== "house") return setIds(ids.includes(id) ? [] : [id]);
    const rooms = ids.filter((x) => units.find((y) => y.id === x)?.kind === "house");
    setIds(rooms.includes(id) ? rooms.filter((x) => x !== id) : [...rooms, id]);
  };

  async function submit() {
    setErr("");
    if (!chosen.length) return setErr("Bifați cel puțin o cameră.");
    if (!nights) return setErr("Ziua plecării trebuie să fie după ziua sosirii.");
    if (!name.trim()) return setErr("Scrieți numele omului.");
    const sum = Math.round(Number(total.replace(/\s/g, "")));
    if (total.trim() === "" || !Number.isFinite(sum) || sum < 0) return setErr("Scrieți prețul înțeles, în lei.");
    const got = paid.trim() === "" ? 0 : Math.round(Number(paid.replace(/\s/g, "")));
    if (!Number.isFinite(got) || got < 0) return setErr("Scrieți câți bani a dat deja, sau lăsați gol.");
    const ok = await save({
      t: "manual",
      unitIds: chosen.map((u) => u.id),
      checkIn: from,
      checkOut: to,
      guests: g,
      name: name.trim(),
      phone: phone.trim(),
      note: note.trim(),
      source,
      total: sum,
      paid: Math.min(got, sum),
    });
    if (ok) {
      setIds([]);
      setName("");
      setPhone("");
      setNote("");
      setTotal("");
      setPaid("");
    }
  }

  return (
    <>
      {back}
      <h2>Rezervare de la telefon, WhatsApp, Viber…</h2>
      <p>Pentru oamenii care au rezervat altfel decât pe site. Scrieți ce v-ați înțeles și prețul, chiar dacă e altul decât pe site. Zilele se închid pe site pentru ceilalți.</p>

      <h3>De unde a rezervat?</h3>
      <div className="mtabs">
        {(Object.keys(SOURCES) as Source[]).map((k) => (
          <button key={k} type="button" aria-pressed={k === source} onClick={() => setSource(k)}>
            {SOURCES[k]}
          </button>
        ))}
      </div>

      <h3>1. Unde stă</h3>
      <div className="mtabs">
        {groups.map((h) => (
          <button key={h} type="button" aria-pressed={h === house} onClick={() => setHouse(h)}>
            {h}
          </button>
        ))}
      </div>
      <div className="mrooms">
        {inHouse.map((u) => (
          <label key={u.id} className="mroom">
            <input type="checkbox" checked={ids.includes(u.id)} onChange={() => toggle(u.id)} />
            <span>
              <b>{shortName(u.name)}</b>
              <small>până la {u.kind === "dorm" ? u.stock : u.capacity} pers.</small>
            </span>
          </label>
        ))}
      </div>
      {inHouse.filter((u) => u.kind === "house").length > 1 && (
        <button
          type="button"
          className="big"
          style={{ width: "100%", marginBottom: 16 }}
          onClick={() => setIds(inHouse.filter((u) => u.kind === "house").map((u) => u.id))}
        >
          Bifez toată pensiunea
        </button>
      )}

      <h3>2. Când</h3>
      <div className="mrow">
        <label className="fld2">
          Vine
          <input type="date" value={from} min={addDays(data.today, -60)} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="fld2">
          Pleacă
          <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>
      {nights > 0 && <p className="note">{nights} {nights > 1 ? "nopți" : "noapte"}</p>}

      <h3>3. Cine</h3>
      <label className="fld2">
        Numele
        <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
      </label>
      <label className="fld2">
        Telefonul
        <input type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="off" />
      </label>
      <label className="fld2">
        Câte persoane
        <input type="number" inputMode="numeric" min={1} value={guests} onChange={(e) => setGuests(e.target.value)} />
      </label>

      <h3>4. Prețul</h3>
      <label className="fld2">
        Prețul înțeles, pentru tot sejurul (lei)
        {sitePrice !== null && <small>Pe site ar fi {lei(sitePrice)}. Puteți scrie alt preț.</small>}
        <input type="number" inputMode="numeric" min={0} value={total} onChange={(e) => setTotal(e.target.value)} placeholder={sitePrice !== null ? String(sitePrice) : ""} />
      </label>
      {sitePrice !== null && total.trim() === "" && (
        <button type="button" className="big" style={{ width: "100%", marginBottom: 16 }} onClick={() => setTotal(String(sitePrice))}>
          Pun prețul de pe site: {lei(sitePrice)}
        </button>
      )}
      <label className="fld2">
        Avans primit (lei)
        <small>Cât a dat deja: avansul sau tot. Lăsați gol dacă n-a dat nimic.</small>
        <input type="number" inputMode="numeric" min={0} value={paid} onChange={(e) => setPaid(e.target.value)} />
      </label>
      <label className="fld2">
        Notiță
        <small>De exemplu: vin cu doi copii, vor dejun la 9.</small>
        <input value={note} onChange={(e) => setNote(e.target.value)} autoComplete="off" />
      </label>

      {total.trim() !== "" && (
        <div className="mmoney">
          <div>
            <span>Total</span>
            <b>{lei(Math.max(0, Math.round(Number(total) || 0)))}</b>
          </div>
          <div>
            <span>Avans primit</span>
            <b>{lei(Math.min(Math.max(0, Math.round(Number(paid) || 0)), Math.max(0, Math.round(Number(total) || 0))))}</b>
          </div>
          <div className="left">
            <span>Rămâne de plătit</span>
            <b>{lei(Math.max(0, Math.round(Number(total) || 0) - Math.max(0, Math.round(Number(paid) || 0))))}</b>
          </div>
        </div>
      )}
      {err && <p className="merr">{err}</p>}
      <button className="big yes" style={{ width: "100%" }} disabled={working} onClick={submit}>
        Salvează rezervarea
      </button>
    </>
  );
}
