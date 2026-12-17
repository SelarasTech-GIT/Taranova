import { and, eq, ne } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { auth, PASSWORD_MIN, requireAdmin } from "../auth.ts";
import { db, schema } from "../db/index.ts";
import { jsonBody } from "../http.ts";
import { passwordProblem } from "../password.ts";

export const password = Router();
password.use(requireAdmin);

/** Ganti password sendiri. Sesi di perangkat lain ikut dicabut. */
password.put("/", jsonBody, async (req, res) => {
  const body = z.object({ password: z.string() }).safeParse(req.body);
  if (!body.success) return void res.status(400).json({ error: "invalid" });
  const problem = passwordProblem(body.data.password, PASSWORD_MIN);
  if (problem) return void res.status(400).json({ error: problem });
  const ctx = await auth.$context;
  await ctx.internalAdapter.updatePassword(res.locals.userId, await ctx.password.hash(body.data.password));
  await db.delete(schema.session)
    .where(and(eq(schema.session.userId, res.locals.userId), ne(schema.session.id, res.locals.sessionId)));
  res.json({ ok: true });
});
