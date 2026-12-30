"use client";

import { useState } from "react";
import type { AdminData, Op } from "@/lib/admin";
import { addDays, eachNight, nightsBetween, parseDay } from "@/lib/dates";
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
      <BigDates data={data} unitIds={ids} from={from} to={to} set={(a, b) => { setFrom(a); setTo(b); }} />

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
        Prețul total înțeles (lei)
        <small>O singură sumă pentru toată rezervarea: toate camerele bifate și toate nopțile.</small>
        {sitePrice !== null && <small>Pe site ar fi {lei(sitePrice)}. Puteți scrie alt preț.</small>}
        <input type="number" inputMode="numeric" min={0} value={total} onChange={(e) => setTotal(e.target.value)} placeholder={sitePrice !== null ? String(sitePrice) : ""} />
      </label>
      {sitePrice !== null && total.trim() === "" && (
        <button type="button" className="big" style={{ width: "100%", marginBottom: 16 }} onClick={() => setTotal(String(sitePrice))}>
          Pun prețul de pe site: {lei(sitePrice)}
        </button>
      )}
      <label className="fld2">
        Avans primit, în total (lei)
        <small>Cât a dat omul deodată pentru toată rezervarea, oricâte camere ar fi. Lăsați gol dacă n-a dat nimic.</small>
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

const MON = ["ianuarie", "februarie", "martie", "aprilie", "mai", "iunie", "iulie", "august", "septembrie", "octombrie", "noiembrie", "decembrie"];
const WD = ["duminică", "luni", "marți", "miercuri", "joi", "vineri", "sâmbătă"];
const longDay = (d: string) => {
  const x = parseDay(d);
  return `${WD[x.getUTCDay()]}, ${x.getUTCDate()} ${MON[x.getUTCMonth()]}`;
};

/**
 * A big calendar for the stay: tap the day they come, then the day they leave.
 * The nights already taken in the ticked rooms are marked, so a double booking shows at once.
 */
function BigDates({ data, unitIds, from, to, set }: { data: AdminData; unitIds: number[]; from: string; to: string; set: (from: string, to: string) => void }) {
  const [month, setMonth] = useState(from.slice(0, 8) + "01");
  const [picking, setPicking] = useState<"from" | "to">("from");
  const taken = new Set<string>();
  for (const b of data.bookings)
    if (unitIds.includes(b.unitId) && ["pending", "confirmed", "paid"].includes(b.status)) for (const d of eachNight(b.checkIn, b.checkOut)) taken.add(d);
  for (const b of data.blocked) if (unitIds.includes(b.unitId)) taken.add(b.day);

  const first = parseDay(month);
  const pad = (first.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const shift = (k: number) => new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + k, 1)).toISOString().slice(0, 10);
  const name = (m: string) => MON[parseDay(m).getUTCMonth()];
  const nights = to > from ? nightsBetween(from, to) : 0;

  const tap = (d: string) => {
    if (picking === "from" || d <= from) {
      set(d, addDays(d, 1));
      setPicking("to");
    } else {
      set(from, d);
      setPicking("from");
    }
  };

  const cells: React.ReactNode[] = [];
  for (let i = 0; i < pad; i++) cells.push(<span key={"p" + i} />);
  for (let n = 1; n <= days; n++) {
    const d = addDays(month, n - 1);
    const stay = d >= from && d < to;
    const busy = taken.has(d);
    const cls = d === from || d === to ? "sel" : stay ? "sel" : busy ? "bk" : "free";
    cells.push(
      <button key={d} type="button" className={`d ${cls}${busy ? " taken" : ""}`} disabled={d < addDays(data.today, -60)} onClick={() => tap(d)} aria-pressed={stay || d === to}>
        <span className="num">{n}</span>
        <span className="st" aria-hidden="true">
          {d === from ? "vine" : d === to ? "pleacă" : busy ? "👤" : ""}
        </span>
      </button>,
    );
  }
  const clash = eachNight(from, to).some((d) => taken.has(d));

  return (
    <div className="mdates">
      <p className="howto">
        {picking === "from" ? (
          <>
            <b>Apăsați ziua când vine</b>, apoi ziua când pleacă.
          </>
        ) : (
          <>
            Acum <b>apăsați ziua când pleacă</b>.
          </>
        )}
      </p>
      <div className="calh">
        <button type="button" aria-label={`Luna ${name(shift(-1))}`} onClick={() => setMonth(shift(-1))}>
          ‹ <small>{name(shift(-1))}</small>
        </button>
        <b>
          {name(month)[0].toUpperCase() + name(month).slice(1)} {first.getUTCFullYear()}
        </b>
        <button type="button" aria-label={`Luna ${name(shift(1))}`} onClick={() => setMonth(shift(1))}>
          <small>{name(shift(1))}</small> ›
        </button>
      </div>
      <div className="cal">
        {["Lu", "Ma", "Mi", "Jo", "Vi", "Sâ", "Du"].map((w) => (
          <span key={w} className="w">
            {w}
          </span>
        ))}
        {cells}
      </div>
      <div className="mmoney">
        <div>
          <span>Vine</span>
          <b>{longDay(from)}</b>
        </div>
        <div>
          <span>Pleacă</span>
          <b>{longDay(to)}</b>
        </div>
        <div>
          <span>Nopți</span>
          <b>{nights}</b>
        </div>
      </div>
      {clash && unitIds.length > 0 && <p className="merr">În unele din aceste nopți camera e deja ocupată (👤). Alegeți alte zile sau altă cameră.</p>}
    </div>
  );
}
