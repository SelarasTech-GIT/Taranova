import { Router } from "express";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "../db/index.ts";
import { requireAdmin } from "../auth.ts";
import { jsonBody } from "../http.ts";
import { revalidateFrontend } from "../notify.ts";

export const SECTION_KEYS = [
  "site", "hero", "services", "team", "process", "roles",
  "requirements", "references", "contact", "enquiryPage", "legal",
] as const;
const keySchema = z.enum(SECTION_KEYS);
const localeSchema = z.enum(["en", "de"]);

export const publicContent = Router();

// Semua section satu bahasa: { hero: {...}, services: {...}, ... }
publicContent.get("/:locale", async (req, res) => {
  const locale = localeSchema.safeParse(req.params.locale);
  if (!locale.success) return void res.status(400).json({ error: "bad locale" });
  const rows = await db.select().from(schema.siteContent).where(eq(schema.siteContent.locale, locale.data));
  // Frontend yang meng-cache (use cache + revalidate). Jangan di-cache CDN, agar edit admin langsung terbaca.
  res.set("Cache-Control", "no-store").json(Object.fromEntries(rows.map((r) => [r.key, r.data])));
});

export const adminContent = Router();
adminContent.use(requireAdmin);

adminContent.put("/:locale/:key", jsonBody, async (req, res) => {
  const locale = localeSchema.safeParse(req.params.locale);
  const key = keySchema.safeParse(req.params.key);
  if (!locale.success || !key.success) return void res.status(400).json({ error: "bad params" });
  const body: unknown = req.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) return void res.status(400).json({ error: "body must be an object" });
  await db
    .insert(schema.siteContent)
    .values({ key: key.data, locale: locale.data, data: body })
    .onDuplicateKeyUpdate({ set: { data: body, updatedAt: new Date() } });
  await revalidateFrontend();
  res.json({ ok: true });
});

// Simpan beberapa bahasa satu section sekaligus (dipakai editor: gambar dan data bersama ikut ke bahasa lain).
adminContent.put("/:key", jsonBody, async (req, res) => {
  const key = keySchema.safeParse(req.params.key);
  const body = z.record(localeSchema, z.record(z.string(), z.unknown())).safeParse(req.body);
  if (!key.success || !body.success || !Object.keys(body.data).length) return void res.status(400).json({ error: "bad request" });
  await db.transaction(async (tx) => {
    for (const [locale, data] of Object.entries(body.data)) {
      await tx.insert(schema.siteContent).values({ key: key.data, locale, data })
        .onDuplicateKeyUpdate({ set: { data, updatedAt: new Date() } });
    }
  });
  await revalidateFrontend();
  res.json({ ok: true });
});

adminContent.get("/:locale/:key", async (req, res) => {
  const locale = localeSchema.safeParse(req.params.locale);
  const key = keySchema.safeParse(req.params.key);
  if (!locale.success || !key.success) return void res.status(400).json({ error: "bad params" });
  const [row] = await db.select().from(schema.siteContent)
    .where(and(eq(schema.siteContent.key, key.data), eq(schema.siteContent.locale, locale.data)));
  if (!row) return void res.status(404).json({ error: "not found" });
  res.json(row.data);
});
