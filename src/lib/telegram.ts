import "server-only";
import { randomBytes } from "node:crypto";
import { inArray } from "drizzle-orm";
import { db, schema as s } from "@/db";

/**
 * Messages to the host on Telegram. The host connects her own bot from the panel (no server files to edit):
 * she makes a bot with @BotFather, pastes its key, presses "Start" in the bot, and the panel finds her chat.
 * Several people can get the messages (for example the host and a relative who helps).
 * The old way, TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in the environment, still works when nothing is set in the panel.
 *
 * The key stays on the server: it is never sent to the browser.
 */

const API = (process.env.TELEGRAM_API ?? "https://api.telegram.org").replace(/\/$/, "");
const K = { token: "tgToken", bot: "tgBot", chats: "tgChats", code: "tgCode" } as const;

export type TgChat = { id: number; name: string };
export type TgStatus = { bot: string; chats: TgChat[]; link: string; fromEnv: boolean };

/** The address of the site, used for the button in the message (Telegram accepts only public https links). */
export const siteUrl = () => (process.env.SITE_URL ?? "https://visit-naslavcea.md").replace(/\/$/, "");

/** Text for a message in HTML mode: only these three signs need escaping. */
export const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

async function read() {
  const rows = await db.select().from(s.settings).where(inArray(s.settings.key, Object.values(K)));
  const v = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  let chats: TgChat[] = [];
  try {
    chats = JSON.parse(v[K.chats] || "[]");
  } catch {}
  return { token: v[K.token] ?? "", bot: v[K.bot] ?? "", chats, code: v[K.code] ?? "" };
}

async function save(values: Partial<Record<keyof typeof K, string>>) {
  for (const [k, value] of Object.entries(values)) {
    const key = K[k as keyof typeof K];
    await db.insert(s.settings).values({ key, value }).onConflictDoUpdate({ target: s.settings.key, set: { value } });
  }
}

type TgReply<T> = { ok: true; result: T } | { ok: false; description?: string; error_code?: number };

async function call<T>(token: string, method: string, body?: object): Promise<TgReply<T>> {
  try {
    const res = await fetch(`${API}/bot${token}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body ?? {}),
      signal: AbortSignal.timeout(15_000),
    });
    return (await res.json()) as TgReply<T>;
  } catch (e) {
    return { ok: false, description: e instanceof Error ? e.message : "fără legătură" };
  }
}

/** Where messages go: what the host connected in the panel, otherwise the old settings from the environment. */
async function target(): Promise<{ token: string; chats: number[] }> {
  const st = await read();
  if (st.token && st.chats.length) return { token: st.token, chats: st.chats.map((c) => c.id) };
  const token = process.env.TELEGRAM_BOT_TOKEN ?? "";
  const chats = (process.env.TELEGRAM_CHAT_ID ?? "")
    .split(",")
    .map((x) => Number(x.trim()))
    .filter((x) => Number.isFinite(x) && x !== 0);
  return { token, chats };
}

/**
 * Sends a message to everyone connected. `html` is already escaped; `button` adds a button that opens a page.
 * Returns how many got it (0 when Telegram is not connected: the text then goes to the server log).
 */
export async function sendTelegram(html: string, button?: { text: string; url: string }): Promise<number> {
  // Someone who pressed "Start" in the bot since the last look gets this message too, without anyone pressing anything in the panel.
  if ((await read()).token) await tgFindChats().catch(() => null);
  const { token, chats } = await target();
  if (!token || !chats.length) {
    console.log("[telegram, neconfigurat]\n" + html.replace(/<[^>]+>/g, ""));
    return 0;
  }
  // Telegram refuses buttons that point to a local address.
  const okUrl = button && /^https:\/\/(?!localhost|127\.)/.test(button.url);
  let sent = 0;
  for (const chat_id of chats) {
    const r = await call(token, "sendMessage", {
      chat_id,
      text: html,
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
      ...(okUrl ? { reply_markup: { inline_keyboard: [[{ text: button!.text, url: button!.url }]] } } : {}),
    });
    if (r.ok) sent++;
    else console.error("Telegram a refuzat mesajul:", r.description);
  }
  return sent;
}

// ---- connecting from the panel ----

export async function tgStatus(): Promise<TgStatus> {
  const st = await read();
  return {
    bot: st.bot,
    chats: st.chats,
    link: st.bot ? `https://t.me/${st.bot}?start=${st.code}` : "",
    fromEnv: !st.token && !!process.env.TELEGRAM_BOT_TOKEN && !!process.env.TELEGRAM_CHAT_ID,
  };
}

/** Step 1: the key from @BotFather. Checked with Telegram before it is kept. */
export async function tgSetToken(raw: string): Promise<{ ok: true; status: TgStatus } | { ok: false; error: string }> {
  const token = raw.trim().replace(/\s+/g, "");
  if (!/^\d{5,}:[\w-]{30,}$/.test(token))
    return { ok: false, error: "Cheia nu pare corectă. Copiați tot rândul de după „Use this token to access the HTTP API”." };
  const me = await call<{ username: string; is_bot: boolean }>(token, "getMe");
  if (!me.ok)
    return {
      ok: false,
      error: me.error_code === 401 ? "Telegram nu cunoaște această cheie. Copiați-o din nou de la @BotFather." : "Nu am putut vorbi cu Telegram. Verificați internetul și reîncercați.",
    };
  // Messages are read with getUpdates, which does not work while a webhook is set.
  await call(token, "deleteWebhook");
  const st = await read();
  const sameBot = st.token === token;
  await save({ token, bot: me.result.username, code: randomBytes(6).toString("hex"), chats: sameBot ? JSON.stringify(st.chats) : "[]" });
  return { ok: true, status: await tgStatus() };
}

/** Step 2: the host pressed "Start" in her bot. Finds who did it and sends them a first message. */
export async function tgFindChats(): Promise<{ ok: true; added: TgChat[]; status: TgStatus } | { ok: false; error: string }> {
  const st = await read();
  if (!st.token) return { ok: false, error: "Întâi puneți cheia botului (pasul 1)." };
  type Update = { update_id: number; message?: { text?: string; chat: { id: number; type: string; first_name?: string; last_name?: string; username?: string } } };
  const up = await call<Update[]>(st.token, "getUpdates", { timeout: 0, allowed_updates: ["message"] });
  if (!up.ok)
    return {
      ok: false,
      error:
        up.error_code === 409
          ? "Același bot e folosit și de alt program sau site, care îi citește mesajele înaintea noastră. Faceți un bot nou la @BotFather doar pentru acest site și puneți cheia lui la pasul 1."
          : "Nu am putut vorbi cu Telegram. Reîncercați peste un minut.",
    };
  const chats = [...st.chats];
  const added: TgChat[] = [];
  const hinted = new Set<number>();
  for (const u of up.result) {
    const m = u.message;
    if (!m || m.chat.type !== "private") continue;
    if (chats.some((c) => c.id === m.chat.id)) continue;
    if (!m.text?.trim().toLowerCase().startsWith("/start")) {
      // Wrote something else (for example "salut") without pressing Start: tell them what to do.
      if (!hinted.has(m.chat.id)) {
        hinted.add(m.chat.id);
        await call(st.token, "sendMessage", { chat_id: m.chat.id, text: "Ca să primiți mesajele despre rezervări, apăsați aici: /start" });
      }
      continue;
    }
    const name = [m.chat.first_name, m.chat.last_name].filter(Boolean).join(" ") || (m.chat.username ? "@" + m.chat.username : "Telegram");
    const c = { id: m.chat.id, name };
    chats.push(c);
    added.push(c);
  }
  // Mark the messages as read, so the next search starts clean.
  const last = up.result.at(-1);
  if (last) await call(st.token, "getUpdates", { offset: last.update_id + 1, timeout: 0 });
  if (added.length) {
    await save({ chats: JSON.stringify(chats) });
    for (const c of added)
      await call(st.token, "sendMessage", {
        chat_id: c.id,
        parse_mode: "HTML",
        text: `✅ <b>Gata, ${esc(c.name)}!</b>\nAici veți primi un mesaj de fiecare dată când cineva vrea să rezerve la Complexul Turistic Rural Naslavcea.`,
      });
  }
  return { ok: true, added, status: await tgStatus() };
}

export async function tgTest(): Promise<number> {
  return sendTelegram(
    "🔔 <b>Mesaj de probă</b>\nAșa arată mesajele despre rezervările noi. Totul funcționează.",
    { text: "Deschide panoul", url: `${siteUrl()}/admin` },
  );
}

export async function tgRemoveChat(id: number): Promise<TgStatus> {
  const st = await read();
  await save({ chats: JSON.stringify(st.chats.filter((c) => c.id !== id)) });
  return tgStatus();
}

export async function tgDisconnect(): Promise<TgStatus> {
  await db.delete(s.settings).where(inArray(s.settings.key, Object.values(K)));
  return tgStatus();
}
