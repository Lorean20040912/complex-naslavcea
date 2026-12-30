import "server-only";

/**
 * Messages for new bookings. Each channel works only when its keys are set in the environment;
 * without them the message is just written to the server log.
 *   Telegram → connected by the host from the panel (or TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID)
 *   RESEND_API_KEY, MAIL_FROM, HOST_EMAIL → emails through Resend
 */

export async function email(to: string, subject: string, text: string) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM;
  if (!key || !from || !to) {
    console.log(`[email, neconfigurat] către ${to || "(fără adresă)"}: ${subject}\n${text}`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from, to, subject, text }),
  });
  if (!res.ok) console.error("Emailul nu a plecat:", res.status, await res.text());
}

export const hostEmail = () => process.env.HOST_EMAIL ?? "";
