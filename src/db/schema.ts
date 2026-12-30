import { sqliteTable, text, integer, uniqueIndex, index } from "drizzle-orm/sqlite-core";
import { secret } from "./secret";

/** Text in the three site languages. */
export type I18n = { ro: string; ru: string; en: string };
export type I18nList = { ro: string[]; ru: string[]; en: string[] };

/** One of the four guesthouses of the complex. */
export const properties = sqliteTable("properties", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slug: text("slug").notNull().unique(),
  name: text("name", { mode: "json" }).$type<I18n>().notNull(),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  sort: integer("sort").notNull().default(0),
});

/**
 * Something a guest books: a room, a place in the shared attic (dorm), or a camping place.
 * `stock` is how many identical ones exist (a room is 1, the attic has 9 places, camping has 10 tents).
 * `priceMode`: per_person = price × guests × nights; per_unit = price × quantity × nights.
 */
export const units = sqliteTable("units", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  propertyId: integer("property_id").notNull().references(() => properties.id),
  slug: text("slug").notNull().unique(),
  kind: text("kind", { enum: ["house", "dorm", "camping"] }).notNull().default("house"),
  name: text("name", { mode: "json" }).$type<I18n>().notNull(),
  tagline: text("tagline", { mode: "json" }).$type<I18n>().notNull(),
  rooms: text("rooms", { mode: "json" }).$type<I18n>().notNull(),
  features: text("features", { mode: "json" }).$type<I18nList>().notNull(),
  capacity: integer("capacity").notNull(),
  minGuests: integer("min_guests").notNull().default(1),
  stock: integer("stock").notNull().default(1),
  priceMode: text("price_mode", { enum: ["per_person", "per_unit"] }).notNull(),
  priceSummer: integer("price_summer").notNull(),
  priceWinter: integer("price_winter").notNull(),
  // Cold-season surcharge per room and night, on top of the price (used where the price is per bed).
  winterFee: integer("winter_fee").notNull().default(0),
  breakfastIncluded: integer("breakfast_included", { mode: "boolean" }).notNull().default(false),
  // Closed in the cold season (the host's choice): its winter nights cannot be booked.
  summerOnly: integer("summer_only", { mode: "boolean" }).notNull().default(false),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  sort: integer("sort").notNull().default(0),
});

export const photos = sqliteTable(
  "photos",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    unitId: integer("unit_id").references(() => units.id, { onDelete: "cascade" }),
    src: text("src").notNull(),
    alt: text("alt", { mode: "json" }).$type<I18n>().notNull(),
    sort: integer("sort").notNull().default(0),
  },
  (t) => [index("photos_unit_idx").on(t.unitId, t.sort)],
);

/** per_person_night = price × guests × nights; per_person = × guests; per_stay = once. */
export const extras = sqliteTable("extras", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slug: text("slug").notNull().unique(),
  name: text("name", { mode: "json" }).$type<I18n>().notNull(),
  price: integer("price").notNull(),
  mult: text("mult", { enum: ["per_person_night", "per_person", "per_stay"] }).notNull(),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  sort: integer("sort").notNull().default(0),
});

export type BookingStatus = "pending" | "confirmed" | "paid" | "cancelled" | "refused";
export type PayMethod = "card" | "sepa" | "arrival";

export const bookings = sqliteTable(
  "bookings",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    code: text("code").notNull().unique(),
    unitId: integer("unit_id").notNull().references(() => units.id),
    checkIn: text("check_in").notNull(), // YYYY-MM-DD, first night
    checkOut: text("check_out").notNull(), // YYYY-MM-DD, day of departure (not a night)
    guests: integer("guests").notNull(),
    quantity: integer("quantity").notNull().default(1),
    // Personal details: encrypted in the file (see ./secret.ts).
    name: secret("name").notNull(),
    phone: secret("phone").notNull(),
    email: secret("email", { email: true }).notNull().default(""),
    message: secret("message").notNull().default(""),
    lang: text("lang").notNull().default("ro"),
    extras: text("extras", { mode: "json" }).$type<{ slug: string; name: string; amount: number }[]>().notNull(),
    lodging: integer("lodging").notNull(),
    total: integer("total").notNull(),
    payMethod: text("pay_method").$type<PayMethod>().notNull(),
    payPart: text("pay_part", { enum: ["deposit", "full"] }).notNull(),
    amountDue: integer("amount_due").notNull(),
    amountPaid: integer("amount_paid").notNull().default(0),
    status: text("status").$type<BookingStatus>().notNull(),
    seen: integer("seen", { mode: "boolean" }).notNull().default(false),
    createdAt: text("created_at").notNull(),
    // Secret part of the guest's personal link to this booking (no account needed).
    accessKey: text("access_key").notNull().default(""),
    // When the host last changed the status: the guest is told a few minutes later, so an undo sends nothing.
    statusAt: text("status_at").notNull().default(""),
    // Several rooms booked together share the code of the first one; "" for a booking on its own.
    groupCode: text("group_code").notNull().default(""),
    // Where a booking written in by the host came from: "telefon", "whatsapp", "viber", ... ("" for the site).
    source: text("source").notNull().default(""),
  },
  (t) => [index("bookings_unit_dates_idx").on(t.unitId, t.checkIn, t.checkOut), index("bookings_email_idx").on(t.email)],
);

/** Days the host closed by hand. */
export const blockedDays = sqliteTable(
  "blocked_days",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    unitId: integer("unit_id").notNull().references(() => units.id, { onDelete: "cascade" }),
    day: text("day").notNull(),
    // "" = closed by the host; "cal:<id>" = taken on Booking or Airbnb, copied from that calendar link.
    source: text("source").notNull().default(""),
  },
  (t) => [uniqueIndex("blocked_unit_day_idx").on(t.unitId, t.day)],
);

/**
 * The calendar of a room on Booking or Airbnb. Every ~20 minutes the site reads it and closes the nights taken there;
 * the other way, Booking and Airbnb read the site's own calendar of that room (see lib/ical.ts).
 */
export const calendarLinks = sqliteTable(
  "calendar_links",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    unitId: integer("unit_id").notNull().references(() => units.id, { onDelete: "cascade" }),
    site: text("site", { enum: ["booking", "airbnb"] }).notNull(),
    url: text("url").notNull(),
    lastOk: text("last_ok").notNull().default(""),
    error: text("error").notNull().default(""),
  },
  (t) => [uniqueIndex("calendar_unit_site_idx").on(t.unitId, t.site)],
);

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const admins = sqliteTable("admins", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  username: text("username").notNull().unique(),
  displayName: text("display_name").notNull(),
  passwordHash: text("password_hash").notNull(),
  // Google Authenticator key ("" = sign-in with the password only). Encrypted like guests' details.
  totpSecret: secret("totp_secret").notNull().default(""),
});

export const sessions = sqliteTable("sessions", {
  tokenHash: text("token_hash").primaryKey(),
  adminId: integer("admin_id").notNull().references(() => admins.id, { onDelete: "cascade" }),
  expiresAt: text("expires_at").notNull(),
});

/** A guest signed in to "My bookings" (with Google, Facebook or a link sent by email). */
export const guestSessions = sqliteTable("guest_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  email: secret("email", { email: true }).notNull(),
  name: secret("name").notNull().default(""),
  provider: text("provider", { enum: ["email", "google", "facebook"] }).notNull(),
  expiresAt: text("expires_at").notNull(),
});

/** One-time sign-in links sent by email. */
export const guestLinks = sqliteTable("guest_links", {
  tokenHash: text("token_hash").primaryKey(),
  email: secret("email", { email: true }).notNull(),
  expiresAt: text("expires_at").notNull(),
});

/** Emails already sent to guests, so each one goes out once. */
export const mailLog = sqliteTable(
  "mail_log",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    bookingId: integer("booking_id").notNull().references(() => bookings.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    sentAt: text("sent_at").notNull(),
  },
  (t) => [uniqueIndex("mail_once_idx").on(t.bookingId, t.kind)],
);
