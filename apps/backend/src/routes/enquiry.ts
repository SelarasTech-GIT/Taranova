import { Router } from "express";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "../db/index.ts";
import { requireAdmin } from "../auth.ts";
import { jsonBody } from "../http.ts";
import { sendEnquiryMail } from "../notify.ts";

const input = z.object({
  company: z.string().trim().min(1).max(200),
  contact: z.string().trim().min(1).max(200),
  email: z.string().trim().email().max(200),
  phone: z.string().trim().max(60).optional(),
  occupations: z.string().trim().max(300).optional(),
  places: z.string().trim().max(60).optional(),
  start: z.string().trim().max(100).optional(),
  message: z.string().trim().max(5000).optional(),
  consent: z.literal(true),
  website: z.string().optional(), // honeypot
});

export const publicEnquiry = Router();
publicEnquiry.post("/", jsonBody, async (req, res) => {
  const parsed = input.safeParse(req.body);
  if (!parsed.success) return void res.status(400).json({ error: "invalid", issues: parsed.error.flatten().fieldErrors });
  const d = parsed.data;
  if (d.website) return void res.json({ ok: true }); // bot: pura-pura sukses
  await db.insert(schema.enquiries).values({
    company: d.company, contact: d.contact, email: d.email, phone: d.phone || null,
    occupations: d.occupations || null, places: d.places || null,
    startDate: d.start || null, message: d.message || null,
  });
  void sendEnquiryMail({ company: d.company, contact: d.contact, email: d.email, phone: d.phone, occupations: d.occupations, places: d.places, start: d.start, message: d.message });
  res.status(201).json({ ok: true });
});

export const adminEnquiry = Router();
adminEnquiry.use(requireAdmin);
const idSchema = z.string().uuid();
adminEnquiry.get("/", async (_req, res) => {
  res.json(await db.select().from(schema.enquiries).orderBy(desc(schema.enquiries.createdAt)));
});
adminEnquiry.patch("/:id", jsonBody, async (req, res) => {
  const id = idSchema.safeParse(req.params.id);
  if (!id.success) return void res.status(400).json({ error: "invalid id" });
  const body = z.object({ handled: z.boolean() }).safeParse(req.body);
  if (!body.success) return void res.status(400).json({ error: "invalid" });
  await db.update(schema.enquiries).set({ handled: body.data.handled }).where(eq(schema.enquiries.id, id.data));
  res.json({ ok: true });
});
adminEnquiry.delete("/:id", async (req, res) => {
  const id = idSchema.safeParse(req.params.id);
  if (!id.success) return void res.status(400).json({ error: "invalid id" });
  await db.delete(schema.enquiries).where(eq(schema.enquiries.id, id.data));
  res.json({ ok: true });
});
