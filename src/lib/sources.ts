/** Where a booking agreed outside the site came from, as the panel shows it. */
export const SOURCES = {
  telefon: "📞 La telefon",
  whatsapp: "💬 WhatsApp",
  viber: "💜 Viber",
  telegram: "✈️ Telegram",
  facebook: "📘 Facebook / Instagram",
  personal: "🤝 Personal",
  altfel: "✏️ Altfel",
} as const;
export type Source = keyof typeof SOURCES;
