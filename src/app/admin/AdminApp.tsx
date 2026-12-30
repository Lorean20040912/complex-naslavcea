"use client";

import { useEffect, useRef, useState } from "react";
import type { AdminBooking, AdminData, Op } from "@/lib/admin";
import { addDays, eachNight, nightsBetween, parseDay } from "@/lib/dates";
import {
  changePassword,
  totpBegin,
  totpConfirm,
  totpOff,
  totpStatus,
  logoutAction,
  markSeen,
  runOp,
  sync,
  telegramDisconnect,
  telegramFind,
  telegramPoll,
  telegramRemove,
  telegramStatus,
  telegramTest,
  telegramToken,
  type Patch,
  type TgResult,
} from "./actions";
import type { TgStatus } from "@/lib/telegram";
import type { Revs } from "@/lib/rev";
import { houseName, shortName } from "@/lib/units";
import { isWinter } from "@/lib/pricing";
import { Calendars } from "./Calendars";
import { ManualBooking } from "./ManualBooking";
import { SOURCES, type Source } from "@/lib/sources";

type View = "home" | "rez" | "cal" | "pret" | "poze" | "setari" | "ajutor" | "leg" | "tg" | "tel";

const MON = ["ianuarie", "februarie", "martie", "aprilie", "mai", "iunie", "iulie", "august", "septembrie", "octombrie", "noiembrie", "decembrie"];
const lei = (n: number) => `${Math.round(n).toLocaleString("ro-RO")} lei`;
const fmt = (d: string) => {
  const x = parseDay(d);
  return `${x.getUTCDate()} ${MON[x.getUTCMonth()]}`;
};
const WD = ["duminică", "luni", "marți", "miercuri", "joi", "vineri", "sâmbătă"];
/** "vineri, 3 ianuarie" */
const fmtLong = (d: string) => `${WD[parseDay(d).getUTCDay()]}, ${fmt(d)}`;
const HOLDING = ["pending", "confirmed", "paid"];
const STATUS: Record<string, string> = {
  pending: "Așteaptă răspunsul",
  confirmed: "Confirmată",
  paid: "Plătită",
  refused: "Refuzată",
  cancelled: "Anulată",
};

/** Shrinks a phone photo before sending it, so it uploads fast on a slow connection. */
async function shrink(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.88));
    return blob ?? file;
  } catch {
    return file;
  }
}

export function AdminApp({ initial, revs, who, start = "home", tg }: { initial: AdminData; revs: Revs; who: string; start?: "home" | "rez"; tg: boolean }) {
  const [data, setData] = useState(initial);
  // The versions of the data this screen has; the server sends only the parts that differ.
  const revsRef = useRef(revs);
  const merge = (patch: Patch, r?: Revs) => {
    if (r) revsRef.current = r;
    setData((d) => ({ ...d, ...patch }));
  };
  const [view, setView] = useState<View>(start);
  const [tgOn, setTgOn] = useState(tg);
  const [unitId, setUnitId] = useState(initial.units.find((u) => u.active)?.id ?? 0);
  // In the calendar, more rooms ticked together with `unitId`: closing days or a phone booking then covers all of them.
  const [extraIds, setExtraIds] = useState<number[]>([]);
  const [month, setMonth] = useState(initial.today.slice(0, 8) + "01");
  const [sel, setSel] = useState<{ a: string | null; b: string | null }>({ a: null, b: null });
  // Days chosen in the calendar, carried into the phone-booking form.
  const [telPreset, setTelPreset] = useState<{ unitIds: number[]; checkIn: string; checkOut: string } | null>(null);
  const [undo, setUndo] = useState<{ ops: Op[]; msg: string } | null>(null);
  const [toast, setToast] = useState<{ msg: string; err?: boolean } | null>(null);
  const [ask, setAsk] = useState<{ title: string; text: string; yes: string; fn: () => void } | null>(null);
  const [working, setWorking] = useState(false);
  // Opened from the Telegram button: the bookings show at once, the new ones marked "Nouă".
  const [freshIds, setFreshIds] = useState<Set<number>>(() => new Set(start === "rez" ? initial.bookings.filter((b) => !b.seen).map((b) => b.id) : []));
  const askRef = useRef<HTMLDialogElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const say = (msg: string, err = false) => {
    setToast({ msg, err });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), err ? 5000 : 2800);
  };

  useEffect(() => {
    if (start !== "rez") return;
    window.history.replaceState(null, "", "/admin");
    const ids = initial.bookings.filter((b) => !b.seen).map((b) => b.id);
    if (ids.length) markSeen(ids).catch(() => {});
  }, [start, initial.bookings]);

  useEffect(() => {
    if (ask) askRef.current?.showModal();
    else askRef.current?.close();
  }, [ask]);

  // Changes made from another phone or computer (and new bookings) show up here on their own:
  // every 20 seconds, when the phone wakes up, when the browser comes back to this tab.
  useEffect(() => {
    let busy = false;
    const again = async () => {
      if (busy || document.visibilityState !== "visible") return;
      busy = true;
      try {
        const r = await sync(revsRef.current);
        if (r) merge(r.data, r.revs);
      } catch {
        // no signal right now: the next try will catch up
      } finally {
        busy = false;
      }
    };
    const t = setInterval(again, 20_000);
    document.addEventListener("visibilitychange", again);
    window.addEventListener("focus", again);
    window.addEventListener("pageshow", again);
    window.addEventListener("online", again);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", again);
      window.removeEventListener("focus", again);
      window.removeEventListener("pageshow", again);
      window.removeEventListener("online", again);
    };
  }, []);

  function go(v: View) {
    setView(v);
    setUndo(null);
    setSel({ a: null, b: null });
    window.scrollTo(0, 0);
    if (v !== "rez")
      sync(revsRef.current)
        .then((r) => r && merge(r.data, r.revs))
        .catch(() => {});
    if (v === "rez") {
      const ids = data.bookings.filter((b) => !b.seen).map((b) => b.id);
      setFreshIds(new Set(ids));
      if (ids.length) {
        markSeen(ids);
        setData({ ...data, bookings: data.bookings.map((b) => ({ ...b, seen: true })) });
      }
    }
  }

  /** Runs one or more changes; on success the opposite changes become the "Undo" button. */
  /** Applies the changes in order; true when all of them went through. */
  async function change(ops: Op[], msg: string): Promise<boolean> {
    if (working) return false;
    setWorking(true);
    const undoOps: Op[] = [];
    let ok = true;
    try {
      for (const op of ops) {
        const r = await runOp(op, revsRef.current);
        if (!r.ok) {
          say(r.error, true);
          ok = false;
          break;
        }
        merge(r.data, r.revs);
        undoOps.unshift(r.undo);
      }
      if (undoOps.length) setUndo({ ops: undoOps, msg });
    } finally {
      setWorking(false);
    }
    return ok;
  }

  async function doUndo() {
    if (!undo || working) return;
    setWorking(true);
    try {
      for (const op of undo.ops) {
        const r = await runOp(op, revsRef.current);
        if (!r.ok) {
          say(r.error, true);
          return;
        }
        merge(r.data, r.revs);
      }
      setUndo(null);
      say("Gata, totul e ca înainte.");
    } finally {
      setWorking(false);
    }
  }

  const active = data.units.filter((u) => u.active);
  const unit = active.find((u) => u.id === unitId) ?? active[0];
  // Units are named "Pensiune · Camera": group them by guesthouse.
  const groups = [...new Set(active.map((u) => houseName(u.name)))].map((h) => ({ h, units: active.filter((u) => houseName(u.name) === h) }));
  const unitName = (id: number) => data.units.find((u) => u.id === id)?.name ?? "";
  const back = (
    <button className="big" onClick={() => go("home")}>
      ← Înapoi la început
    </button>
  );
  const picker = (
    <div className="pick" role="group" aria-label="Alegeți camera">
      {groups.map((g) => (
        <div className="pgroup" key={g.h}>
          {g.h && <span className="ph">{g.h}</span>}
          {g.units.map((u) => (
            <button
              key={u.id}
              aria-pressed={u.id === unit.id}
              onClick={() => {
                setUnitId(u.id);
                setSel({ a: null, b: null });
              }}
            >
              {u.id === unit.id ? "✓ " : ""}
              {shortName(u.name)}
            </button>
          ))}
        </div>
      ))}
    </div>
  );

  // The calendar's room choice: tap to tick or untick, as many rooms as needed, or a whole guesthouse at once.
  const ticked = [unit.id, ...extraIds.filter((id) => id !== unit.id && active.some((u) => u.id === id))];
  const setTicked = (ids: number[]) => {
    if (!ids.length) return;
    setUnitId(ids[0]);
    setExtraIds(ids.slice(1));
    setSel({ a: null, b: null });
  };
  const multiPicker = (
    <div className="pick" role="group" aria-label="Alegeți camerele">
      {groups.map((g) => {
        const houseRooms = g.units.filter((u) => u.kind === "house");
        const all = houseRooms.length > 1 && houseRooms.every((u) => ticked.includes(u.id));
        return (
          <div className="pgroup" key={g.h}>
            {g.h && (
              <span className="ph">
                {g.h}
                {houseRooms.length > 1 && (
                  <button className="linkish" onClick={() => setTicked(all ? [houseRooms[0].id] : houseRooms.map((u) => u.id))}>
                    {all ? "doar prima cameră" : "toată pensiunea"}
                  </button>
                )}
              </span>
            )}
            {g.units.map((u) => {
              const on = ticked.includes(u.id);
              return (
                <button
                  key={u.id}
                  aria-pressed={on}
                  onClick={() => setTicked(on ? ticked.filter((x) => x !== u.id) : active.filter((x) => ticked.includes(x.id) || x.id === u.id).map((x) => x.id))}
                >
                  {on ? "✓ " : ""}
                  {shortName(u.name)}
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );

  const money = (b: AdminBooking) => {
    // Bookings written in by the host: total, advance and what is left, plainly.
    if (b.code.startsWith("TEL-") && HOLDING.includes(b.status))
      return `Total ${lei(b.total)} · Avans ${lei(b.amountPaid)} · Rămâne ${lei(Math.max(0, b.total - b.amountPaid))}`;
    if (!HOLDING.includes(b.status))
      return b.amountPaid > 0 ? `Plătise ${lei(b.amountPaid)}: banii trebuie întorși.` : `Total: ${lei(b.total)}. Nu a plătit nimic.`;
    if (b.amountPaid >= b.total) return `Plătit tot: ${lei(b.total)}`;
    if (b.amountPaid > 0) return `Avans plătit: ${lei(b.amountPaid)}. La sosire mai plătește ${lei(b.total - b.amountPaid)}.`;
    if (b.payMethod === "sepa" && b.status === "pending")
      return `Plătește prin transfer ${lei(b.amountDue)}, cu codul ${b.code}. Verificați în bancă dacă au venit banii. Total: ${lei(b.total)}.`;
    if (b.payMethod === "card" && b.status === "pending") return `Plata cu cardul nu s-a terminat. Total: ${lei(b.total)}.`;
    return `Plătește la sosire: ${lei(b.total)}`;
  };

  /** Money received for rooms booked together, spread over the rooms in proportion to their price. */
  const spread = (members: AdminBooking[], paid: number) => {
    const sum = members.reduce((a, x) => a + x.total, 0);
    const parts = members.map((x) => (sum ? Math.floor((paid * x.total) / sum) : Math.floor(paid / members.length)));
    parts[0] += paid - parts.reduce((a, x) => a + x, 0);
    return parts;
  };

  const card = (one: AdminBooking) => {
    // Rooms booked together are one booking for the host: one card, one total, one advance, one rest; every button acts on all of them.
    const members = one.groupCode
      ? data.bookings.filter((x) => x.groupCode === one.groupCode).sort((x, y) => unitName(x.unitId).localeCompare(unitName(y.unitId), "ro", { numeric: true }))
      : [one];
    const sum = (k: "total" | "amountPaid" | "amountDue" | "guests") => members.reduce((a, x) => a + x[k], 0);
    const b: AdminBooking = members.length > 1 ? { ...one, total: sum("total"), amountPaid: sum("amountPaid"), amountDue: sum("amountDue"), guests: sum("guests") } : one;
    const all = (status: AdminBooking["status"], paid: (x: AdminBooking) => number): Op[] => members.map((x) => ({ t: "status", id: x.id, status, amountPaid: paid(x) }));
    const n = nightsBetween(b.checkIn, b.checkOut);
    const holding = HOLDING.includes(b.status);
    const tel = b.phone.replace(/[^+\d]/g, "");
    return (
      <article key={b.id} className={`rc ${b.status === "pending" ? "p" : ""} ${holding ? "" : "off"}`}>
        {freshIds.has(b.id) && b.status === "pending" ? <span className="badge new">Nouă</span> : <span className="badge">{STATUS[b.status]}</span>}
        <b className="n">{b.name}</b>
        <p>
          <b>
            {members.length > 1
              ? `${houseName(unitName(b.unitId)) || ""} · ${members.length} camere: ${members.map((x) => shortName(unitName(x.unitId))).join(", ")}`
              : unitName(b.unitId)}
            {b.quantity > 1 ? ` × ${b.quantity}` : ""}
          </b>
          , {b.guests} {b.guests > 1 ? "persoane" : "persoană"}
        </p>
        <p>
          Vine <b>{fmtLong(b.checkIn)}</b>, pleacă {fmtLong(b.checkOut)} · {n} {n > 1 ? "nopți" : "noapte"}
        </p>
        <p>{money(b)}</p>
        {b.extras.length > 0 && <p>Extra: {b.extras.map((x) => x.name).join(", ")}</p>}
        {b.phone && <p>Telefon: {b.phone}</p>}
        {b.email && <p>Email: {b.email}</p>}
        {b.message && <p>Mesaj: {b.message}</p>}
        {b.code.startsWith("TEL-") && <p className="grp">Rezervare scrisă de dumneavoastră · {SOURCES[b.source as Source] ?? SOURCES.telefon}</p>}
        <p className="note">Cod: {b.code}</p>
        {holding && (
          <div className="acts">
            {b.status === "pending" && (
              <button
                className="big yes"
                disabled={working}
                onClick={() =>
                  b.payMethod === "sepa"
                    ? change(
                        all(b.amountDue >= b.total ? "paid" : "confirmed", (x) => x.amountDue),
                        "Rezervarea e confirmată, banii sunt notați." + (b.email ? " ✉️ Clientul primește un email peste 3 minute." : ""),
                      )
                    : change(all("confirmed", (x) => x.amountPaid), "Rezervarea e confirmată." + (b.email ? " ✉️ Clientul primește un email peste 3 minute." : ""))
                }
              >
                {b.payMethod === "sepa" ? "Au venit banii, confirmă" : "Confirmă"}
              </button>
            )}
            {b.status === "confirmed" && b.amountPaid < b.total && (
              <button
                className="big yes"
                disabled={working}
                onClick={() => change(all("paid", (x) => x.total), `${b.name} a plătit tot.` + (b.email ? " ✉️ Clientul primește un email peste 3 minute." : ""))}
              >
                A plătit tot
              </button>
            )}
            {b.status !== "pending" && b.amountPaid < b.total && (
              <button
                className="big"
                disabled={working}
                onClick={() => {
                  const raw = window.prompt(`Cât a dat în total până acum, în lei? (din ${b.total})`, String(b.amountPaid || ""));
                  if (raw === null) return;
                  const v = Math.round(Number(raw.replace(/\s/g, "")));
                  if (!Number.isFinite(v) || v < 0) return say("Scrieți o sumă în lei, de exemplu 2000.", true);
                  const paid = Math.min(v, b.total);
                  const parts = spread(members, paid);
                  change(
                    members.map((x, i) => ({ t: "status", id: x.id, status: paid >= b.total ? "paid" : "confirmed", amountPaid: Math.min(parts[i], x.total) }) as Op),
                    `Notat: a dat ${lei(paid)}. Rămâne ${lei(b.total - paid)}.`,
                  );
                }}
              >
                Notez avansul primit
              </button>
            )}
            {tel && (
              <a className="big" href={`tel:${tel}`}>
                Sună clientul
              </a>
            )}
            <button
              className="big no"
              disabled={working}
              onClick={() =>
                setAsk({
                  title: b.status === "pending" ? "Refuzați rezervarea?" : "Anulați rezervarea?",
                  text: `${b.name}, ${fmt(b.checkIn)} – ${fmt(b.checkOut)}. Zilele devin libere pe site.${b.amountPaid ? " Clientul a plătit deja, deci trebuie să îi întoarceți banii." : ""}`,
                  yes: b.status === "pending" ? "Da, refuz" : "Da, anulez",
                  fn: () =>
                    change(
                      all(b.status === "pending" ? "refused" : "cancelled", (x) => x.amountPaid),
                      (b.status === "pending" ? "Rezervarea a fost refuzată." : "Rezervarea a fost anulată.") + (b.email ? " ✉️ Clientul primește un email peste 3 minute." : ""),
                    ),
                })
              }
            >
              {b.status === "pending" ? "Refuză" : "Anulează rezervarea"}
            </button>
          </div>
        )}
      </article>
    );
  };

  const pendingCount = data.bookings.filter((b) => b.status === "pending" && b.checkOut >= data.today).length;
  const newCount = data.bookings.filter((b) => !b.seen).length;
  const upcoming = data.bookings
    .filter((b) => (b.status === "confirmed" || b.status === "paid") && b.checkOut > data.today && b.checkIn <= addDays(data.today, 30))
    .filter((b, i, list) => !b.groupCode || list.findIndex((x) => x.groupCode === b.groupCode) === i)
    .slice(0, 4);

  let body: React.ReactNode = null;

  if (view === "home")
    body = (
      <>
        <h2>Bună ziua!</h2>
        {pendingCount > 0 && (
          <button className="alert" onClick={() => go("rez")}>
            <b>🔔 {pendingCount > 1 ? `${pendingCount} rezervări noi așteaptă` : "O rezervare nouă așteaptă"} răspunsul dumneavoastră</b>
            <span>Apăsați aici ca să o vedeți →</span>
          </button>
        )}
        <section className="soon">
          <h3>Cine vine în curând</h3>
          {upcoming.length ? (
            <ul>
              {upcoming.map((b) => (
                <li key={b.id}>
                  <b>{b.checkIn === data.today ? "Azi" : b.checkIn === addDays(data.today, 1) ? "Mâine" : fmtLong(b.checkIn)}</b>
                  <span>
                    {b.name} · {unitName(b.unitId)} · {b.guests} {b.guests > 1 ? "persoane" : "persoană"} · {nightsBetween(b.checkIn, b.checkOut)}{" "}
                    {nightsBetween(b.checkIn, b.checkOut) > 1 ? "nopți" : "noapte"}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p>Nu vine nimeni în următoarele 30 de zile.</p>
          )}
        </section>
        {!tgOn && (
          <button className="tghint" onClick={() => go("tg")}>
            <b>📲 Primiți rezervările pe Telegram</b>
            <span>Un mesaj pe telefon de fiecare dată când cineva vrea să rezerve. Se leagă o singură dată →</span>
          </button>
        )}
        <h3>Ce doriți să faceți?</h3>
        <div className="tiles">
          <button onClick={() => go("cal")}>
            <i className="ic" aria-hidden="true">📅</i>
            <b>Închid zile · Rezervare la telefon</b>
            <span>Când o cameră e ocupată, sau cineva a sunat</span>
          </button>
          <button onClick={() => go("rez")}>
            <i className="ic" aria-hidden="true">📋</i>
            <b>Rezervările</b>
            <span>{newCount ? `${newCount} noi` : "Toate, cu telefonul oamenilor"}</span>
          </button>
          <button onClick={() => go("pret")}>
            <i className="ic" aria-hidden="true">💰</i>
            <b>Prețuri</b>
            <span>Camere și servicii</span>
          </button>
          <button onClick={() => go("poze")}>
            <i className="ic" aria-hidden="true">🖼️</i>
            <b>Poze</b>
            <span>Adăugați sau ștergeți</span>
          </button>
        </div>
        <div className="acts">
          <button className="big" onClick={() => go("tg")}>
            📲 Mesaje pe Telegram{tgOn ? " ✓" : ""}
          </button>
          <button className="big" onClick={() => go("leg")}>
            🌐 Booking și Airbnb
          </button>
          <button className="big" onClick={() => go("setari")}>
            ⚙️ Date de plată și setări
          </button>
          <button className="big" onClick={() => go("ajutor")}>
            ❓ Am nevoie de ajutor
          </button>
        </div>
      </>
    );

  if (view === "tel")
    body = (
      <ManualBooking
        key={telPreset ? `${telPreset.unitIds.join(",")}-${telPreset.checkIn}-${telPreset.checkOut}` : "new"}
        preset={telPreset}
        data={data}
        back={back}
        working={working}
        save={async (op) => {
          const ok = await change([op], "Rezervarea a fost salvată.");
          if (ok) {
            setTelPreset(null);
            say("Rezervarea a fost salvată. O găsiți la Rezervări și în calendar.");
            setView("rez");
            window.scrollTo(0, 0);
          }
          return ok;
        }}
      />
    );

  if (view === "rez") {
    // One entry per booking: rooms booked together show once.
    const firsts = (list: AdminBooking[]) => list.filter((b) => !b.groupCode || list.find((x) => x.groupCode === b.groupCode) === b);
    const live = data.bookings.filter((b) => b.checkOut >= data.today);
    const pending = live.filter((b) => b.status === "pending");
    const ok = live.filter((b) => b.status === "confirmed" || b.status === "paid");
    const closed = data.bookings.filter((b) => !HOLDING.includes(b.status)).slice(-5).reverse();
    body = (
      <>
        {back}
        <button className="big yes" style={{ width: "100%", marginBottom: 8 }} onClick={() => go("tel")}>
          📞 Adaug o rezervare de la telefon, WhatsApp…
        </button>
        {ok.length > 0 && (
          <div className="mmoney" aria-label="Banii pentru cei care urmează să vină">
            <div>
              <span>
                Urmează să vină: {firsts(ok).length} {firsts(ok).length > 1 ? "rezervări" : "rezervare"}
              </span>
              <b>{lei(ok.reduce((a, b) => a + b.total, 0))}</b>
            </div>
            <div>
              <span>Avansuri primite</span>
              <b>{lei(ok.reduce((a, b) => a + b.amountPaid, 0))}</b>
            </div>
            <div className="left">
              <span>Mai e de încasat</span>
              <b>{lei(ok.reduce((a, b) => a + Math.max(0, b.total - b.amountPaid), 0))}</b>
            </div>
          </div>
        )}
        <h3>Așteaptă răspunsul dumneavoastră</h3>
        {pending.length ? firsts(pending).map(card) : <p>Nu e nimic de confirmat.</p>}
        <h3>Urmează să vină</h3>
        {ok.length ? firsts(ok).map(card) : <p>Deocamdată nu vine nimeni.</p>}
        {closed.length > 0 && (
          <>
            <h3>Refuzate sau anulate de curând</h3>
            {firsts(closed).map(card)}
          </>
        )}
      </>
    );
  }

  if (view === "cal") {
    const first = parseDay(month);
    const pad = (first.getUTCDay() + 6) % 7;
    const days = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    const seasons = { winterStart: data.settings.winterStart ?? "11-01", winterEnd: data.settings.winterEnd ?? "03-31" };
    // Each ticked room keeps its own days; the calendar shows them together.
    const rooms = active.filter((u) => ticked.includes(u.id));
    const many = rooms.length > 1;
    const st = rooms.map((r) => {
      const hold = data.bookings.filter((b) => b.unitId === r.id && HOLDING.includes(b.status));
      const taken = new Map<string, number>();
      for (const b of hold) for (const d of eachNight(b.checkIn, b.checkOut)) taken.set(d, (taken.get(d) ?? 0) + b.quantity);
      const blocked = new Set(data.blocked.filter((b) => b.unitId === r.id).map((b) => b.day));
      const ext = new Set(data.blocked.filter((b) => b.unitId === r.id && b.ext).map((b) => b.day));
      // Closed all winter (the attic): those nights show closed and cannot be opened here.
      const snow = new Set<string>();
      if (r.summerOnly) for (let n = 0; n < 45; n++) { const d = addDays(month, n - 7); if (isWinter(d, seasons)) snow.add(d); }
      for (const d of snow) blocked.add(d);
      return { r, hold, taken, blocked, ext, snow, full: (d: string) => (taken.get(d) ?? 0) >= r.stock };
    });
    const s0 = st[0];
    const snow = new Set([...s0.snow].filter((d) => st.every((x) => x.snow.has(d))));
    const taken = s0.taken;
    const blocked = new Set([...s0.blocked].filter((d) => st.every((x) => x.blocked.has(d))));
    const ext = new Set([...s0.ext].filter((d) => st.every((x) => x.ext.has(d))));
    const isFull = (d: string) => st.some((x) => x.full(d) && !x.blocked.has(d));
    const someShut = (d: string) => st.filter((x) => x.blocked.has(d) || x.full(d)).length;
    const whoOn = (d: string) => st.flatMap((x) => x.hold.filter((b) => b.checkIn <= d && d < b.checkOut));

    // The chosen days, first to last, whatever order they were tapped in.
    const from = sel.a && sel.b && sel.b < sel.a ? sel.b : sel.a;
    const to = sel.a && sel.b ? (sel.b < sel.a ? sel.a : sel.b) : sel.a;
    const range: string[] = [];
    if (from && to) for (let d = from; d <= to; d = addDays(d, 1)) range.push(d);
    const inRange = (d: string) => !!from && !!to && d >= from && d <= to;
    // What closing or opening does, room by room: a room's client days are never touched.
    const closeOps = st.map((x) => ({ id: x.r.id, days: range.filter((d) => !x.blocked.has(d) && !x.full(d)) })).filter((o) => o.days.length);
    const openOps = st.map((x) => ({ id: x.r.id, days: range.filter((d) => x.blocked.has(d) && !x.snow.has(d)) })).filter((o) => o.days.length);
    const toClose = [...new Set(closeOps.flatMap((o) => o.days))];
    const toOpen = [...new Set(openOps.flatMap((o) => o.days))];
    const allFree = range.length > 0 && st.every((x) => range.every((d) => !x.blocked.has(d) && !x.full(d)));
    const clientDays = range.filter((d) => isFull(d));
    const clients = [...new Map(range.flatMap(whoOn).map((b) => [b.id, b])).values()];

    const monthName = (d: Date) => MON[d.getUTCMonth()][0].toUpperCase() + MON[d.getUTCMonth()].slice(1);
    const shift = (k: number) => new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + k, 1));
    const prev = shift(-1);
    const next = shift(1);
    const canPrev = month > data.today.slice(0, 8) + "01";

    const tap = (day: string) => {
      if (!sel.a || sel.b) setSel({ a: day, b: null });
      else setSel({ a: sel.a, b: day });
    };

    const cells: React.ReactNode[] = [];
    for (let i = 0; i < pad; i++) cells.push(<span key={"p" + i} />);
    for (let n = 1; n <= days; n++) {
      const day = addDays(month, n - 1);
      const t = many ? someShut(day) : (taken.get(day) ?? 0);
      const full = many ? isFull(day) : t >= unit.stock;
      const blk = blocked.has(day);
      const fromExt = ext.has(day);
      const past = day < data.today;
      const state = blk ? "blk" : full ? "bk" : t ? "part" : "free";
      cells.push(
        <button
          key={day}
          className={`d ${state} ${inRange(day) ? "sel" : ""} ${day === data.today ? "today" : ""}`}
          disabled={past || working}
          aria-pressed={inRange(day)}
          aria-label={`${n} ${MON[first.getUTCMonth()]}${snow.has(day) ? ", închis iarna" : fromExt ? ", rezervat pe Booking sau Airbnb" : blk ? ", închis de dumneavoastră" : full ? ", rezervat de client" : t ? `, ${t} din ${many ? rooms.length : unit.stock} ocupate` : ", liber"}`}
          onClick={() => tap(day)}
        >
          <span className="num">{n}</span>
          <span className="st" aria-hidden="true">
            {snow.has(day) ? "❄️" : fromExt ? "🌐" : blk ? "🔒" : full ? "👤" : t ? `${t}/${many ? rooms.length : unit.stock}` : ""}
          </span>
        </button>,
      );
    }

    const rangeText = from && to ? (from === to ? fmtLong(from) : `${fmtLong(from)} – ${fmtLong(to)}`) : "";
    const nDays = range.length;

    body = (
      <>
        {back}
        <h2>Închid zile · Rezervare la telefon</h2>
        <p className="note">Bifați camera (sau mai multe, ori toată pensiunea) și zilele. Apoi fie doar le închideți, fie scrieți cine vine și prețul înțeles la telefon.</p>
        <h3>Ce camere? Puteți bifa mai multe</h3>
        {multiPicker}

        <div className="legend big-legend">
          <span>
            <i className="lg free" /> Liber
          </span>
          <span>
            <i className="lg blk">🔒</i> Închis de dumneavoastră
          </span>
          {rooms.some((r) => r.summerOnly) && (
            <span>
              <i className="lg blk">❄️</i> Închis iarna
            </span>
          )}
          <span>
            <i className="lg bk">👤</i> Vine un client
          </span>
          {ext.size > 0 && (
            <span>
              <i className="lg blk">🌐</i> Rezervat pe Booking sau Airbnb
            </span>
          )}
        </div>

        <p className="howto">
          {!sel.a ? (
            <>
              <b>Apăsați pe prima zi</b>, apoi pe ultima zi. Pentru o singură zi, apăsați doar pe ea.
            </>
          ) : !sel.b ? (
            <>
              Acum <b>apăsați pe ultima zi</b>. Sau alegeți mai jos ce faceți cu ziua aleasă.
            </>
          ) : (
            <>Ați ales zilele. Alegeți mai jos ce faceți cu ele.</>
          )}
        </p>

        <div className="calh">
          <button aria-label={`Luna ${monthName(prev)}`} disabled={!canPrev} onClick={() => setMonth(prev.toISOString().slice(0, 10))}>
            ‹ <small>{canPrev ? monthName(prev) : ""}</small>
          </button>
          <b>
            {monthName(first)} {first.getUTCFullYear()}
          </b>
          <button aria-label={`Luna ${monthName(next)}`} onClick={() => setMonth(next.toISOString().slice(0, 10))}>
            <small>{monthName(next)}</small> ›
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

        {from && to && (
          <div className="selbox" role="region" aria-label="Zilele alese">
            <p className="when">
              <b>{rangeText}</b>
              <br />
              {nDays === 1 ? "o zi" : `${nDays} zile`} · {many ? rooms.map((r) => r.name).join("; ") : unit.name}
            </p>
            {clients.length > 0 && (
              <div className="who">
                {clients.map((b) => (
                  <p key={b.id}>
                    👤 <b>{b.name}</b> stă {fmt(b.checkIn)} – {fmt(b.checkOut)}
                    {b.phone && (
                      <>
                        {" · "}
                        <a href={`tel:${b.phone.replace(/[^+\d]/g, "")}`}>sună</a>
                      </>
                    )}
                  </p>
                ))}
                {clientDays.length > 0 && <p className="note">Zilele cu client rămân cum sunt. Rezervarea o schimbați la „Rezervări”.</p>}
              </div>
            )}
            <div className="acts">
              {toClose.length > 0 && (
                <button
                  className="big shut"
                  disabled={working}
                  onClick={async () => {
                    await change(
                      closeOps.map((o) => ({ t: "blockDays", unitId: o.id, days: o.days, on: true }) as Op),
                      `Închis: ${rangeText}${many ? `, ${rooms.length} camere` : ""}. Pe site aceste zile nu se mai pot rezerva.`,
                    );
                    setSel({ a: null, b: null });
                  }}
                >
                  🔒 Închide {toClose.length === 1 ? "ziua" : `cele ${toClose.length} zile`}
                </button>
              )}
              {allFree && (
                <button
                  className="big yes"
                  disabled={working}
                  onClick={() => {
                    // The chosen days are the nights: the guest leaves the morning after the last one.
                    setTelPreset({ unitIds: rooms.map((r) => r.id), checkIn: from!, checkOut: addDays(to!, 1) });
                    setSel({ a: null, b: null });
                    setView("tel");
                    window.scrollTo(0, 0);
                  }}
                >
                  📞 Rezervare de la telefon, WhatsApp…: scriu cine și prețul
                </button>
              )}
              {toOpen.length > 0 && (
                <button
                  className="big yes"
                  disabled={working}
                  onClick={async () => {
                    await change(
                      openOps.map((o) => ({ t: "blockDays", unitId: o.id, days: o.days, on: false }) as Op),
                      `Deschis: ${rangeText}. Oaspeții pot rezerva din nou.`,
                    );
                    setSel({ a: null, b: null });
                  }}
                >
                  🔓 Deschide {toOpen.length === 1 ? "ziua" : `cele ${toOpen.length} zile`}
                </button>
              )}
              <button className="big" onClick={() => setSel({ a: null, b: null })}>
                Renunță
              </button>
            </div>
            {!toClose.length && !toOpen.length && <p className="note">În aceste zile vine un client, nu e nimic de închis.</p>}
          </div>
        )}

        <details className="tip">
          <summary>Sfat: omul pleacă dimineața</summary>
          <p>
            Dacă cineva stă de pe 3 până pe 5, închideți doar 3 și 4. Pe 5 pleacă, iar altcineva poate veni chiar în aceeași zi.
          </p>
        </details>
      </>
    );
  }

  if (view === "pret") {
    const per = (u: (typeof data.units)[number]) =>
      (u.priceMode === "per_person" ? "de persoană, pe noapte" : u.kind === "camping" ? (u.name.includes("roți") ? "de loc, pe noapte" : u.name.startsWith("Foișor") ? "pe zi" : "de cort, pe noapte") : "de cameră, pe noapte") +
      (u.breakfastIncluded ? ", cu dejun inclus" : u.kind !== "camping" ? ", fără dejun" : "");
    const MULT: Record<string, string> = { per_person_night: "de persoană, pe noapte", per_person: "de persoană", per_stay: "o dată" };
    const row = (key: string, title: string, sub: string, value: number, make: (v: number) => Op[]) => (
      <PriceRow key={key} title={title} sub={sub} value={value} working={working} set={(v) => change(make(v), `${title}: ${lei(v)}.`)} />
    );
    const camp = active.filter((u) => u.kind !== "house");
    const rooms = active.filter((u) => u.kind === "house");
    const byHouse = new Map<string, typeof rooms>();
    for (const u of rooms) {
      const house = u.name.split(" · ")[0];
      byHouse.set(house, [...(byHouse.get(house) ?? []), u]);
    }
    const unitRows = (u: (typeof data.units)[number], label: string) => (
      <div key={u.id} className="pgrp">
        <b className="pu">{label}</b>
        {row(`${u.id}s`, `${u.name}, vara`, `☀️ Vara · ${per(u)}`, u.priceSummer, (v) => [{ t: "price", unitId: u.id, field: "priceSummer", value: v }])}
        {row(`${u.id}w`, `${u.name}, iarna`, `❄️ Iarna · ${per(u)}`, u.priceWinter, (v) => [{ t: "price", unitId: u.id, field: "priceWinter", value: v }])}
        {u.winterFee > 0 &&
          row(`${u.id}f`, `${u.name}, supliment iarna`, "de cameră, pe noapte", u.winterFee, (v) => [{ t: "price", unitId: u.id, field: "winterFee", value: v }])}
      </div>
    );
    body = (
      <>
        {back}
        <p className="hint">Apăsați − sau + (câte 1 leu) ori scrieți prețul direct în căsuță și apăsați „Salvează”.</p>
        {[...byHouse].map(([house, list]) => (
          <div key={house}>
            <h3>{house}</h3>
            {list.map((u) => unitRows(u, u.name.split(" · ").slice(1).join(" · ") || u.name))}
          </div>
        ))}
        {camp.length > 0 && (
          <>
            <h3>Podul rural, foișor, cort și casă pe roți</h3>
            <p className="hint">Un singur preț, tot anul, fără dejun.</p>
            {camp.map((u) =>
              row(`${u.id}c`, u.name, `${u.name} · ${per(u)}`, u.priceSummer, (v) => [
                { t: "price", unitId: u.id, field: "priceSummer", value: v },
                { t: "price", unitId: u.id, field: "priceWinter", value: v },
              ]),
            )}
          </>
        )}
        <h3>Servicii</h3>
        {data.extras.map((x) => row(`x${x.id}`, x.name, MULT[x.mult], x.price, (v) => [{ t: "extraPrice", id: x.id, value: v }]))}
        <p>
          Iarna ține de la {fmt("2000-" + (data.settings.winterStart ?? "11-01"))} până la {fmt("2000-" + (data.settings.winterEnd ?? "03-31"))}. O schimbați la „Date de plată și
          setări”. Podul rural, foișorul, locul de cort și locul pentru casa pe roți au un singur preț, tot anul.
        </p>
        <p>Prețul nou apare imediat pe site. Rezervările deja făcute nu se schimbă.</p>
      </>
    );
  }

  if (view === "poze") {
    const photos = unit.photos;
    const upload = async (files: FileList | null) => {
      if (!files?.length || working) return;
      setWorking(true);
      const undoOps: Op[] = [];
      try {
        for (const f of Array.from(files)) {
          const fd = new FormData();
          fd.set("unitId", String(unit.id));
          fd.set("photo", await shrink(f), f.name.replace(/\.\w+$/, "") + ".jpg");
          const res = await fetch("/api/admin/photos", { method: "POST", body: fd });
          const j = await res.json().catch(() => ({ error: "Poza nu s-a putut trimite." }));
          if (!res.ok) {
            say(j.error ?? "Poza nu s-a putut trimite.", true);
            break;
          }
          merge(j.data, j.revs);
          undoOps.unshift(j.undo);
        }
        if (undoOps.length) setUndo({ ops: undoOps, msg: undoOps.length > 1 ? `${undoOps.length} poze adăugate.` : "Poza a fost adăugată." });
      } catch {
        say("Poza nu s-a putut trimite. Verificați internetul.", true);
      } finally {
        setWorking(false);
      }
    };
    body = (
      <>
        {back}
        <h3>1. Alegeți camera</h3>
        {picker}
        <h3>2. Pozele ei</h3>
        <label className="big yes" style={{ width: "100%", marginBottom: 16 }}>
          {working ? "Se trimite…" : "+ Adaugă poze din telefon"}
          <input
            type="file"
            accept="image/*"
            multiple
            disabled={working}
            style={{ position: "absolute", opacity: 0, width: 1, height: 1 }}
            onChange={(e) => {
              upload(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
        <div className="ph">
          {photos.map((p, i) => (
            <figure key={p.id}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.src} alt={`Poza ${i + 1}`} loading="lazy" />
              <p>{i ? `Poza ${i + 1}` : "Prima poză, cea de pe site"}</p>
              <div className="acts">
                {i > 0 && (
                  <button
                    className="big"
                    disabled={working}
                    onClick={() => change([{ t: "photoOrder", unitId: unit.id, ids: [p.id, ...photos.filter((x) => x.id !== p.id).map((x) => x.id)] }], "Poza e acum prima.")}
                  >
                    Pune prima
                  </button>
                )}
                <button
                  className="big no"
                  disabled={working}
                  onClick={() => {
                    if (photos.length < 2) {
                      say("Camera are nevoie de cel puțin o poză.");
                      return;
                    }
                    setAsk({
                      title: "Ștergeți poza?",
                      text: `Poza ${i + 1} de la ${unit.name} nu va mai apărea pe site.`,
                      yes: "Da, șterge",
                      fn: () => change([{ t: "photoDelete", id: p.id }], "Poza a fost ștearsă."),
                    });
                  }}
                >
                  Șterge
                </button>
              </div>
            </figure>
          ))}
        </div>
      </>
    );
  }

  if (view === "setari") body = <Settings data={data} back={back} working={working} save={(values) => change([{ t: "settings", values } as Op], "Setările au fost salvate.")} say={say} />;

  if (view === "leg") body = <Calendars back={back} say={say} />;

  if (view === "tg") body = <Telegram back={back} say={say} onChange={(st) => setTgOn(st.chats.length > 0 || st.fromEnv)} />;

  if (view === "ajutor")
    body = (
      <>
        {back}
        <div className="help">
          <h3>A venit o rezervare</h3>
          <ol>
            <li>Vă vine mesaj pe Telegram. Apăsați butonul „Deschide rezervările” din mesaj.</li>
            <li>Dacă vreți să vorbiți cu omul, apăsați „Sună clientul”.</li>
            <li>Apăsați „Confirmă” sau „Refuză”.</li>
          </ol>
          <h3>Omul a plătit prin transfer</h3>
          <ol>
            <li>Verificați în bancă dacă au venit banii, cu codul rezervării.</li>
            <li>Apăsați „Au venit banii, confirmă”.</li>
          </ol>
          <h3>V-a sunat cineva și vrea să vină</h3>
          <ol>
            <li>Apăsați „Închid sau deschid zile” și alegeți camera.</li>
            <li>Apăsați pe ziua în care vine omul, apoi pe ultima noapte în care doarme.</li>
            <li>Apăsați butonul mare „🔒 Închide”. Zilele nu se mai pot rezerva pe site.</li>
          </ol>
          <h3>Vreți să deschideți zile închise</h3>
          <ol>
            <li>Apăsați pe zilele cu lăcățel 🔒, la fel: prima și ultima.</li>
            <li>Apăsați butonul verde „🔓 Deschide”.</li>
          </ol>
          <h3>Booking și Airbnb</h3>
          <p>
            Zilele cu 🌐 din calendar sunt rezervate pe Booking sau Airbnb. Ele se închid și se deschid singure, nu trebuie să faceți
            nimic. Ca să legați o cameră nouă, apăsați „🌐 Booking și Airbnb” pe prima pagină.
          </p>
          <h3>Ați greșit ceva</h3>
          <p>Apăsați „Anulează ultima schimbare”, jos pe ecran.</p>
          <h3>Emailurile către clienți</h3>
          <p>
            Nu trebuie să scrieți nimic. Când confirmați, refuzați sau notați plata, clientul primește singur un email după 3
            minute. Dacă ați greșit și apăsați „Anulează ultima schimbare” până atunci, emailul nu mai pleacă. Clientul mai primește
            singur un memento de plată cu 7 zile înainte și unul cu adresa și drumul cu 3 zile înainte de sosire.
          </p>
          <h3>Cum găsiți ușor panoul</h3>
          <p>Puneți panoul ca iconiță pe ecranul telefonului, lângă Viber. Se face o singură dată:</p>
          <ol>
            <li>
              <b>Telefon cu Android (Chrome):</b> deschideți panoul, apăsați cele trei puncte <b>⋮</b> sus în dreapta, apoi „Adăugați pe ecranul de pornire”.
            </li>
            <li>
              <b>iPhone (Safari):</b> deschideți panoul, apăsați butonul de partajare <b>⬆</b> jos, apoi „Adaugă pe ecranul principal”.
            </li>
          </ol>
          <p>De acum apăsați iconița „Panou Naslavcea” și intrați direct, fără să căutați.</p>
          <p>
            Panoul se mai deschide și de pe site: pe calculator, iconița cu cheie din dreapta sus; pe telefon, butonul de meniu ☰ sus, apoi „Panoul
            gazdei”. Îl găsiți și jos de tot, pe ultimul rând al site-ului.
          </p>
          <h3>Mesaje pe Telegram</h3>
          <p>
            Ca să primiți rezervările pe Telegram, apăsați pe prima pagină „📲 Mesaje pe Telegram” și urmați cei 3 pași. Acolo puteți adăuga și
            pe altcineva din familie.
          </p>
          <h3>Nu merge ceva</h3>
          <p>Sunați-l pe cel care v-a făcut site-ul.</p>
        </div>
      </>
    );

  return (
    <>
      <div className="ab">
        <span>Panoul gazdei · {who}</span>
        <span className="r">
          <a href="/ro" target="_blank" rel="noopener">
            Vezi site-ul
          </a>
          <form action={logoutAction}>
            <button>Ieșire</button>
          </form>
        </span>
      </div>
      <main className="ap">{body}</main>
      {undo && (
        <div className="undo" role="status">
          <span>{undo.msg}</span>
          <button onClick={doUndo} disabled={working}>
            Anulează ultima schimbare
          </button>
        </div>
      )}
      {toast && (
        <div className={`atoast ${toast.err ? "err" : ""}`} role="status">
          {toast.msg}
        </div>
      )}
      <dialog ref={askRef} className="ask" onClose={() => setAsk(null)}>
        {ask && (
          <>
            <h3>{ask.title}</h3>
            <p>{ask.text}</p>
            <div className="acts">
              <button className="big" onClick={() => setAsk(null)}>
                Nu, înapoi
              </button>
              <button
                className="big no"
                onClick={() => {
                  const fn = ask.fn;
                  setAsk(null);
                  fn();
                }}
              >
                {ask.yes}
              </button>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}

function Settings({
  data,
  back,
  working,
  save,
  say,
}: {
  data: AdminData;
  back: React.ReactNode;
  working: boolean;
  save: (v: Record<string, string>) => void;
  say: (m: string, err?: boolean) => void;
}) {
  const [v, setV] = useState({ ...data.settings });
  const [pw, setPw] = useState({ old: "", next: "" });
  const field = (k: string, label: string, hint?: string, type = "text") => (
    <label className="fld2" key={k}>
      {label}
      {hint && <small>{hint}</small>}
      <input type={type} value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
    </label>
  );
  return (
    <>
      {back}
      <h3>Pentru plata prin transfer</h3>
      <p>Oaspeții primesc aceste date după rezervare. Cât timp IBAN-ul e gol, transferul nu apare pe site.</p>
      {field("sepaHolder", "Titularul contului", "Numele firmei, exact ca în bancă")}
      {field("sepaIban", "IBAN", "Contul în euro, de exemplu MD24…")}
      {field("sepaBank", "Banca", "Numele băncii și codul SWIFT")}
      <h3>Pensiunea</h3>
      {field("phone", "Telefonul de pe site")}
      {field("depositPct", "Avansul, în procente", "De obicei 50. Anularea cu cel puțin 15 zile înainte de sosire întoarce tot avansul.", "number")}
      {field("winterStart", "Prețul de iarnă începe la", "Luna-ziua, de exemplu 11-01 pentru 1 noiembrie")}
      {field("winterEnd", "Prețul de iarnă se termină la", "De exemplu 03-31 pentru 31 martie")}
      <button className="big yes" style={{ width: "100%" }} disabled={working} onClick={() => save(v)}>
        Salvează
      </button>

      <h3>Schimbă parola</h3>
      <label className="fld2">
        Parola de acum
        <input type="password" autoComplete="current-password" value={pw.old} onChange={(e) => setPw({ ...pw, old: e.target.value })} />
      </label>
      <label className="fld2">
        Parola nouă
        <small>Cel puțin 8 semne. Scrieți-o și pe foaia de lângă telefon.</small>
        <input type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
      </label>
      <button
        className="big"
        style={{ width: "100%" }}
        onClick={async () => {
          const err = await changePassword(pw.old, pw.next);
          if (err) say(err, true);
          else {
            setPw({ old: "", next: "" });
            say("Parola a fost schimbată.");
          }
        }}
      >
        Schimbă parola
      </button>

      <TwoStep say={say} />
    </>
  );
}

/** Sign-in in two steps: after the password, the 6-digit code from Google Authenticator on her phone. */
function TwoStep({ say }: { say: (m: string, err?: boolean) => void }) {
  const [on, setOn] = useState<boolean | null>(null);
  const [setup, setSetup] = useState<{ qr: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    totpStatus().then(setOn).catch(() => {});
  }, []);
  const run = async (f: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await f();
    } catch {
      say("Nu a mers. Verificați internetul.", true);
    } finally {
      setBusy(false);
    }
  };
  if (on === null) return null;
  return (
    <>
      <h3>Intrarea în 2 pași (Google Authenticator)</h3>
      {on ? (
        <>
          <p className="ok">✅ Pornită. La intrare se cere parola și codul din aplicație.</p>
          <label className="fld2">
            Ca să o opriți, scrieți parola
            <input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />
          </label>
          <button
            className="big"
            style={{ width: "100%" }}
            disabled={busy || !pw}
            onClick={() =>
              run(async () => {
                if (!confirm("Opriți intrarea în 2 pași? Va rămâne doar parola.")) return;
                const err = await totpOff(pw);
                if (err) return say(err, true);
                setPw("");
                setOn(false);
                say("Intrarea în 2 pași e oprită.");
              })
            }
          >
            Opresc intrarea în 2 pași
          </button>
        </>
      ) : !setup ? (
        <>
          <p>
            Pe lângă parolă, la intrare se va cere un cod de 6 cifre din aplicația Google Authenticator de pe telefonul dumneavoastră. Chiar dacă cineva
            află parola, fără telefon nu poate intra.
          </p>
          <button className="big yes" style={{ width: "100%" }} disabled={busy} onClick={() => run(async () => setSetup(await totpBegin()))}>
            Pornesc intrarea în 2 pași
          </button>
        </>
      ) : (
        <div className="tfa">
          <p>
            <b>1.</b> Instalați pe telefon aplicația <b>Google Authenticator</b> (din Google Play sau App Store).
          </p>
          <p>
            <b>2.</b> În aplicație apăsați <b>+</b>, apoi <b>„Scanați un cod QR”</b>, și îndreptați camera spre pătratul de mai jos.
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={setup.qr} width={220} height={220} alt="Codul QR pentru Google Authenticator" style={{ display: "block", margin: "8px auto", background: "#fff" }} />
          <p>
            <small>
              Dacă sunteți chiar pe telefonul cu aplicația, alegeți „Introduceți o cheie de configurare” și scrieți: <b style={{ userSelect: "all" }}>{setup.secret}</b>
            </small>
          </p>
          <label className="fld2">
            <span>
              <b>3.</b> Scrieți codul de 6 cifre care apare acum în aplicație
            </span>
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={7}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              style={{ fontSize: "1.6rem", letterSpacing: ".3em", textAlign: "center" }}
            />
          </label>
          <button
            className="big yes"
            style={{ width: "100%" }}
            disabled={busy || code.replace(/\D/g, "").length !== 6}
            onClick={() =>
              run(async () => {
                const err = await totpConfirm(code);
                if (err) return say(err, true);
                setSetup(null);
                setCode("");
                setOn(true);
                say("Gata! De acum la intrare se cere și codul din telefon.");
              })
            }
          >
            Verific și pornesc
          </button>
          <button className="big" style={{ width: "100%" }} disabled={busy} onClick={() => setSetup(null)}>
            Renunț
          </button>
        </div>
      )}
    </>
  );
}

/**
 * Connecting Telegram, in three steps the host can do alone on her phone:
 * make a bot with @BotFather and paste its key, press "Start" in the bot, send a test message.
 */
function Telegram({ back, say, onChange }: { back: React.ReactNode; say: (m: string, err?: boolean) => void; onChange: (st: TgStatus) => void }) {
  const [st, setSt] = useState<TgStatus | null>(null);
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [newKey, setNewKey] = useState(false);

  const sayRef = useRef(say);
  useEffect(() => {
    sayRef.current = say;
  });
  useEffect(() => {
    telegramStatus()
      .then(setSt)
      .catch(() => sayRef.current("Nu am putut citi starea. Verificați internetul.", true));
  }, []);

  // While this page is open, whoever presses "Start" in the bot is added on its own, within a few seconds.
  const hasBot = !!st?.bot;
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });
  useEffect(() => {
    if (!hasBot) return;
    const t = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      const r = await telegramPoll().catch(() => null);
      if (r?.added.length) {
        setSt(r.status);
        onChangeRef.current(r.status);
        sayRef.current(`Gata! ${r.added.join(", ")} va primi mesajele. Uitați-vă în Telegram.`);
      }
    }, 6000);
    return () => clearInterval(t);
  }, [hasBot]);

  const run = async (p: () => Promise<TgResult>) => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await p();
      if (r.ok) {
        setSt(r.status);
        onChange(r.status);
        if (r.msg) say(r.msg);
        setNewKey(false);
        setToken("");
      } else say(r.error, true);
    } catch {
      say("Nu a mers. Verificați internetul și reîncercați.", true);
    } finally {
      setBusy(false);
    }
  };

  if (!st)
    return (
      <>
        {back}
        <p>Se încarcă…</p>
      </>
    );

  const askKey = !st.bot || newKey;
  return (
    <>
      {back}
      <h2>Mesaje pe Telegram</h2>
      <p>Când cineva rezervă pe site, vă vine imediat un mesaj pe Telegram: cine e, telefonul, ce cameră și ce zile. Se leagă o singură dată.</p>

      {st.chats.length > 0 ? (
        <div className="tgok">
          <b>✅ Mesajele vin la:</b>
          <ul>
            {st.chats.map((c) => (
              <li key={c.id}>
                <span>{c.name}</span>
                <button
                  disabled={busy}
                  onClick={() => window.confirm(`${c.name} nu va mai primi mesaje. Sigur?`) && run(() => telegramRemove(c.id))}
                >
                  Scoate
                </button>
              </li>
            ))}
          </ul>
          <button className="big yes" disabled={busy} onClick={() => run(telegramTest)}>
            Trimite un mesaj de probă
          </button>
        </div>
      ) : st.fromEnv ? (
        <div className="tgok">
          <b>✅ Mesajele vin deja</b>, prin setările serverului făcute de cel care v-a făcut site-ul. Puteți totuși lega aici botul dumneavoastră.
          <button className="big yes" disabled={busy} onClick={() => run(telegramTest)}>
            Trimite un mesaj de probă
          </button>
        </div>
      ) : null}

      <ol className="tgsteps">
        <li className={st.bot ? "done" : ""}>
          <b>Faceți botul</b>
          {askKey ? (
            <>
              <span className="hint">
                Deschideți Telegram și căutați <b>@BotFather</b> (are bifă albastră). Apăsați „Start”, apoi scrieți <b>/newbot</b>. Dați-i un
                nume, de exemplu <i>Rezervări Naslavcea</i>, apoi un nume care se termină cu „bot”, de exemplu <i>naslavcea_rezervari_bot</i>.
                BotFather vă trimite o cheie lungă: țineți degetul pe ea, copiați-o și puneți-o aici.
              </span>
              <a className="big" href="https://t.me/BotFather" target="_blank" rel="noopener">
                Deschide @BotFather
              </a>
              <label className="fld2">
                Cheia botului
                <input
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="123456789:AAH…"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  inputMode="text"
                />
              </label>
              <button className="big yes" disabled={busy || !token.trim()} onClick={() => run(() => telegramToken(token))}>
                {busy ? "Se verifică…" : "Salvează cheia"}
              </button>
            </>
          ) : (
            <span className="hint">
              ✓ Botul <b>@{st.bot}</b> e legat.{" "}
              <button className="linkish" onClick={() => setNewKey(true)}>
                Schimbă botul
              </button>
            </span>
          )}
        </li>
        <li className={st.chats.length ? "done" : ""}>
          <b>Apăsați „Start” în bot</b>
          <span className="hint">
            Deschideți botul și apăsați butonul „Start” de jos (dacă nu îl vedeți, scrieți-i <b>/start</b>). Cât timp pagina aceasta e deschisă,
            persoana apare singură în listă în câteva secunde. Și altcineva din familie poate primi mesajele: trimiteți-i linkul botului, să
            apese „Start” sau să scrie /start. Va fi adăugat și singur, cel târziu la prima rezervare nouă.
          </span>
          {st.bot ? (
            <div className="acts">
              <a className="big" href={st.link} target="_blank" rel="noopener">
                Deschide @{st.bot}
              </a>
              <button
                className="big"
                onClick={() => {
                  const url = `https://t.me/${st.bot}`;
                  if (navigator.share) navigator.share({ title: "Rezervări Naslavcea", text: "Apăsați „Start” în acest bot ca să primiți rezervările:", url }).catch(() => {});
                  else navigator.clipboard?.writeText(url).then(() => say("Linkul botului e copiat. Trimiteți-l pe Viber sau Telegram."));
                }}
              >
                Trimite linkul altcuiva
              </button>
              <button className="big yes" disabled={busy} onClick={() => run(telegramFind)}>
                {busy ? "Caut…" : "Am apăsat Start"}
              </button>
            </div>
          ) : (
            <span className="hint">Întâi faceți pasul 1.</span>
          )}
        </li>
        <li className={st.chats.length ? "done" : ""}>
          <b>Gata</b>
          <span className="hint">
            Botul vă scrie „Gata” în Telegram. De acum, la fiecare rezervare nouă vine un mesaj cu butonul „Deschide rezervările”, care vă duce
            direct aici.
          </span>
        </li>
      </ol>

      {st.bot && (
        <button className="calremove" disabled={busy} onClick={() => window.confirm("Nu mai vin mesaje pe Telegram. Sigur?") && run(telegramDisconnect)}>
          Deconectează Telegram
        </button>
      )}
    </>
  );
}

/** One price: − and + change it by 1 leu, or the host types it and saves. */
function PriceRow({ title, sub, value, working, set }: { title: string; sub: string; value: number; working: boolean; set: (v: number) => void }) {
  const [txt, setTxt] = useState(String(value));
  const [was, setWas] = useState(value);
  if (was !== value) {
    setWas(value);
    setTxt(String(value));
  }
  const typed = Number(txt.replace(/\D/g, ""));
  const dirty = txt.trim() !== "" && typed !== value;
  return (
    <div className="rc">
      <span className="psub">{sub}</span>
      <div className="pr">
        <button aria-label={`Scade cu 1 leu: ${title}`} disabled={working || value < 1} onClick={() => set(value - 1)}>
          −
        </button>
        <label className="pin">
          <input
            inputMode="numeric"
            aria-label={`Prețul: ${title}`}
            value={txt}
            onChange={(e) => setTxt(e.target.value.replace(/\D/g, "").slice(0, 6))}
            onKeyDown={(e) => e.key === "Enter" && dirty && set(typed)}
          />
          <span>lei</span>
        </label>
        <button aria-label={`Crește cu 1 leu: ${title}`} disabled={working} onClick={() => set(value + 1)}>
          +
        </button>
      </div>
      {dirty && (
        <button className="big yes psave" disabled={working} onClick={() => set(typed)}>
          Salvează {typed} lei
        </button>
      )}
    </div>
  );
}
