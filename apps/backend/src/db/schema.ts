import { boolean, char, datetime, json, mysqlTable, primaryKey, text, varchar } from "drizzle-orm/mysql-core";

// Waktu diisi aplikasi (UTC), tidak bergantung pada zona waktu server MySQL.
const timestamp = (name: string) => datetime(name, { fsp: 3 }).notNull().$defaultFn(() => new Date());

/** Satu baris per (section, bahasa). `data` = objek section persis seperti di frontend/src/content/home.ts */
export const siteContent = mysqlTable(
  "site_content",
  {
    key: varchar("key", { length: 64 }).notNull(),
    locale: varchar("locale", { length: 8 }).notNull().default("en"),
    data: json("data").notNull(),
    updatedAt: timestamp("updated_at"),
  },
  (t) => [primaryKey({ columns: [t.key, t.locale] })],
);

// Panjang kolom sama dengan batas validasi di routes/enquiry.ts.
export const enquiries = mysqlTable("enquiries", {
  id: char("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  company: varchar("company", { length: 200 }).notNull(),
  contact: varchar("contact", { length: 200 }).notNull(),
  email: varchar("email", { length: 200 }).notNull(),
  phone: varchar("phone", { length: 60 }),
  occupations: varchar("occupations", { length: 300 }),
  places: varchar("places", { length: 60 }),
  startDate: varchar("start_date", { length: 100 }),
  message: text("message"),
  handled: boolean("handled").notNull().default(false),
  createdAt: timestamp("created_at"),
});

export * from "./auth-schema.ts";
