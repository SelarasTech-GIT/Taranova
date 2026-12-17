// Tabel yang dipakai Better Auth. Nama kolom (properti) harus sama dengan model Better Auth.
import { boolean, datetime, index, mysqlTable, text, varchar } from "drizzle-orm/mysql-core";

const id = () => varchar("id", { length: 36 }).primaryKey();
const time = (name: string) => datetime(name, { fsp: 3 });

export const user = mysqlTable("user", {
  id: id(),
  name: varchar("name", { length: 200 }).notNull(),
  email: varchar("email", { length: 200 }).notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: varchar("role", { length: 20 }).notNull().default("user"),
  createdAt: time("created_at").notNull(),
  updatedAt: time("updated_at").notNull(),
});

const userId = () => varchar("user_id", { length: 36 }).notNull().references(() => user.id, { onDelete: "cascade" });

export const session = mysqlTable("session", {
  id: id(),
  userId: userId(),
  token: varchar("token", { length: 255 }).notNull().unique(),
  expiresAt: time("expires_at").notNull(),
  ipAddress: varchar("ip_address", { length: 64 }),
  userAgent: text("user_agent"),
  createdAt: time("created_at").notNull(),
  updatedAt: time("updated_at").notNull(),
}, (t) => [index("session_user_id_idx").on(t.userId)]);

export const account = mysqlTable("account", {
  id: id(),
  userId: userId(),
  accountId: varchar("account_id", { length: 255 }).notNull(),
  providerId: varchar("provider_id", { length: 64 }).notNull(),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: time("access_token_expires_at"),
  refreshTokenExpiresAt: time("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: time("created_at").notNull(),
  updatedAt: time("updated_at").notNull(),
}, (t) => [index("account_user_id_idx").on(t.userId)]);

export const verification = mysqlTable("verification", {
  id: id(),
  identifier: varchar("identifier", { length: 255 }).notNull(),
  value: text("value").notNull(),
  expiresAt: time("expires_at").notNull(),
  createdAt: time("created_at").notNull(),
  updatedAt: time("updated_at").notNull(),
}, (t) => [index("verification_identifier_idx").on(t.identifier)]);
