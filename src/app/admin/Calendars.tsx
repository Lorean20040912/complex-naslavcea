"use client";

import { useEffect, useState } from "react";
import type { CalData, CalLink } from "@/app/api/admin/calendars/route";

type Site = "booking" | "airbnb";
const NAME: Record<Site, string> = { booking: "Booking", airbnb: "Airbnb" };
/** Where the two addresses are, in each platform's own menus. */
const WHERE: Record<Site, { put: string; take: string }> = {
  booking: {
    put: "În Booking (extranet): „Tarife și disponibilitate” → „Sincronizare calendare” → „Adaugă o conexiune” → „Importă calendar”. Lipiți acolo adresa.",
    take: "Tot acolo, la „Exportă calendar”, apăsați „Copiază linkul”.",
  },
  airbnb: {
    put: "În Airbnb: „Calendar” → alegeți camera → „Disponibilitate” → „Conectează calendare” → „Importă calendarul”. Lipiți adresa și scrieți un nume, de exemplu „Site”.",
    take: "Tot acolo, la „Exportă calendarul”, apăsați „Copiază linkul”.",
  },
};

const when = (iso: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  const today = new Date().toDateString() === d.toDateString();
  const t = d.toLocaleTimeString("ro-RO", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return today
    ? `azi, la ${t}`
    : `${d.toLocaleDateString("ro-RO", { day: "numeric", month: "long" })}, la ${t}`;
};

/** "Booking și Airbnb": link each room's calendar once; from then on the nights stay the same everywhere by themselves. */
export function Calendars({
  back,
  say,
}: {
  back: React.ReactNode;
  say: (msg: string, err?: boolean) => void;
}) {
  const [data, setData] = useState<CalData | null>(null);
  const [failed, setFailed] = useState(false);
  const [unitId, setUnitId] = useState(0);

  useEffect(() => {
    fetch("/api/admin/calendars", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: CalData) => {
        setData(d);
        setUnitId(d.rooms[0]?.unitId ?? 0);
      })
      .catch(() => setFailed(true));
  }, []);

  if (failed)
    return (
      <>
        {back}
        <p className="howto">
          Nu s-a putut deschide. Verificați internetul și încercați din nou.
        </p>
      </>
    );
  if (!data)
    return (
      <>
        {back}
        <p className="howto">Se deschide…</p>
      </>
    );

  const room = data.rooms.find((r) => r.unitId === unitId) ?? data.rooms[0];
  const linkOf = (id: number, site: Site) =>
    data.links.find((l) => l.unitId === id && l.site === site);
  const houses = [...new Set(data.rooms.map((r) => r.house))];

  return (
    <>
      {back}
      <h2>Booking și Airbnb</h2>
      <p className="howto">
        Legați fiecare cameră <b>o singură dată</b>. După aceea, când cineva
        rezervă pe Booking sau Airbnb, site-ul închide singur zilele acelea (în
        cel mult 20 de minute). Și invers: rezervările de pe site și zilele
        închise de dumneavoastră apar singure pe Booking și Airbnb.
      </p>

      <h3>Ce cameră?</h3>
      {houses.map((h) => (
        <div key={h} className="calhouse">
          <p className="calh">{h}</p>
          <div className="calrooms">
            {data.rooms
              .filter((r) => r.house === h)
              .map((r) => {
                const on = (["booking", "airbnb"] as Site[]).filter((s) =>
                  linkOf(r.unitId, s),
                );
                return (
                  <button
                    key={r.unitId}
                    className={r.unitId === room?.unitId ? "on" : ""}
                    aria-pressed={r.unitId === room?.unitId}
                    onClick={() => {
                      setUnitId(r.unitId);
                      // on a phone the two cards are below the list: bring them up
                      requestAnimationFrame(() =>
                        document
                          .getElementById("calcards")
                          ?.scrollIntoView({
                            behavior: "smooth",
                            block: "start",
                          }),
                      );
                    }}
                  >
                    <b>{r.name}</b>
                    <span>
                      {on.length
                        ? `✅ ${on.map((s) => NAME[s]).join(" și ")}`
                        : "Nelegată"}
                    </span>
                  </button>
                );
              })}
          </div>
        </div>
      ))}

      {room && (
        <div className="calcards" id="calcards">
          <h3 className="calfor">
            {room.house} · {room.name}
          </h3>
          {(["booking", "airbnb"] as Site[]).map((site) => (
            <SiteCard
              key={room.unitId + site}
              site={site}
              unitId={room.unitId}
              roomName={room.name}
              feed={`${data.base}${room.slug}-${site}.ics`}
              link={linkOf(room.unitId, site)}
              onData={setData}
              say={say}
            />
          ))}
        </div>
      )}

      <div className="help">
        <h3>Nu aveți încă cont pe Booking sau Airbnb?</h3>
        <p>
          Faceți întâi contul și adăugați camerele acolo. Apoi veniți aici și
          legați fiecare cameră. Dacă vă e greu, sunați-l pe cel care v-a făcut
          site-ul.
        </p>
      </div>
    </>
  );
}

function SiteCard(props: {
  site: Site;
  unitId: number;
  roomName: string;
  feed: string;
  link?: CalLink;
  onData: (d: CalData) => void;
  say: (m: string, e?: boolean) => void;
}) {
  const { site, unitId, roomName, feed, link, onData, say } = props;
  const [url, setUrl] = useState(link?.url ?? "");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(feed);
    } catch {
      // older phones: select the text so a long press can copy it
      const box = document.getElementById(
        `feed-${site}`,
      ) as HTMLInputElement | null;
      box?.select();
      document.execCommand?.("copy");
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 4000);
  }

  async function save(value: string) {
    setBusy(true);
    try {
      const r = await fetch("/api/admin/calendars", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ unitId, site, url: value }),
      });
      const j = await r.json();
      if (!r.ok)
        return say(j.error ?? "Nu s-a salvat. Încercați din nou.", true);
      onData(j.data);
      if (!value) {
        setUrl("");
        say(`${roomName}: legătura cu ${NAME[site]} a fost scoasă.`);
      } else if (j.ok) say(`Gata! ${roomName} este legată de ${NAME[site]}.`);
      else say(j.error, true);
    } catch {
      say("Nu s-a salvat. Verificați internetul și încercați din nou.", true);
    } finally {
      setBusy(false);
    }
  }

  const state = !link ? "off" : link.error ? "err" : "ok";

  return (
    <section className={`calcard c-${state}`}>
      <header>
        <h3>{NAME[site]}</h3>
        <span className="pill">
          {state === "ok"
            ? "✅ Legat"
            : state === "err"
              ? "⚠️ Nu merge"
              : "Nelegat"}
        </span>
      </header>

      <ol>
        <li>
          <b>Dați adresa site-ului către {NAME[site]}.</b>
          <span className="hint">{WHERE[site].put}</span>
          <div className="row">
            <input
              id={`feed-${site}`}
              readOnly
              value={feed}
              onFocus={(e) => e.currentTarget.select()}
              aria-label={`Adresa calendarului pentru ${NAME[site]}`}
            />
            <button className="big yes" onClick={copy}>
              {copied ? "✓ Copiat" : "📋 Copiază"}
            </button>
          </div>
        </li>
        <li>
          <b>Luați adresa de la {NAME[site]} și lipiți-o aici.</b>
          <span className="hint">{WHERE[site].take}</span>
          <div className="row">
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://… .ics"
              inputMode="url"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              aria-label={`Adresa calendarului de pe ${NAME[site]}`}
            />
            <button
              className="big yes"
              disabled={busy || !url.trim() || url.trim() === link?.url}
              onClick={() => save(url)}
            >
              {busy ? "Se verifică…" : "Salvează"}
            </button>
          </div>
        </li>
      </ol>

      {link && (
        <p className={`calstate c-${state}`}>
          {link.error ? (
            link.error
          ) : (
            <>
              Ultima verificare: {when(link.lastOk)}.{" "}
              {link.nights
                ? `${link.nights} ${link.nights === 1 ? "noapte rezervată" : "nopți rezervate"} pe ${NAME[site]} de acum încolo.`
                : `Nicio rezervare pe ${NAME[site]} deocamdată.`}
            </>
          )}
        </p>
      )}
      {link && (
        <button
          className="calremove"
          disabled={busy}
          onClick={() =>
            confirm(`Scoateți legătura cu ${NAME[site]} pentru ${roomName}?`) &&
            save("")
          }
        >
          Scoate legătura
        </button>
      )}
    </section>
  );
}
