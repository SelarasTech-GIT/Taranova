import { desc, eq } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { auth, PASSWORD_MIN, requireAdmin, requireSuperadmin } from "../auth.ts";
import { db, schema } from "../db/index.ts";
import { jsonBody } from "../http.ts";
import { passwordProblem } from "../password.ts";

/** Kelola akun dashboard. Hanya superadmin. */
export const users = Router();
users.use(requireAdmin, requireSuperadmin);

// Daftar hanya berisi akun admin; superadmin tidak ditampilkan.
users.get("/", async (_req, res) => {
  res.json(await db.select({
    id: schema.user.id, name: schema.user.name, email: schema.user.email,
    role: schema.user.role, createdAt: schema.user.createdAt,
  }).from(schema.user).where(eq(schema.user.role, "admin")).orderBy(desc(schema.user.createdAt)));
});

const input = z.object({
  name: z.string().trim().min(1).max(200),
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string(),
});

/** Buat akun admin. Langsung aktif, tanpa verifikasi email. Role tidak bisa dipilih. */
users.post("/", jsonBody, async (req, res) => {
  const body = input.safeParse(req.body);
  if (!body.success) return void res.status(400).json({ error: "Please enter a name and a valid email." });
  const problem = passwordProblem(body.data.password, PASSWORD_MIN);
  if (problem) return void res.status(400).json({ error: problem });
  const ctx = await auth.$context;
  if (await ctx.internalAdapter.findUserByEmail(body.data.email)) return void res.status(409).json({ error: "An account with this email already exists." });
  const hash = await ctx.password.hash(body.data.password);
  const created = await ctx.internalAdapter.createUser(
    { email: body.data.email, name: body.data.name, emailVerified: true, role: "admin" }, { method: "admin" });
  await ctx.internalAdapter.linkAccount({ userId: created.id, providerId: "credential", accountId: created.id, password: hash });
  res.status(201).json({ id: created.id });
});

/** Hapus akun admin (beserta sesinya). Diri sendiri dan superadmin tidak bisa dihapus. */
users.delete("/:id", async (req, res) => {
  const id = req.params.id;
  if (id === res.locals.userId) return void res.status(400).json({ error: "You cannot delete your own account." });
  const [found] = await db.select({ role: schema.user.role }).from(schema.user).where(eq(schema.user.id, id));
  if (!found) return void res.status(404).json({ error: "not found" });
  if (found.role === "superadmin") return void res.status(403).json({ error: "A superadmin cannot be deleted here." });
  await db.delete(schema.user).where(eq(schema.user.id, id));
  res.json({ ok: true });
});
