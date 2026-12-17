import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { fromNodeHeaders, toNodeHandler } from "better-auth/node";
import { eq } from "drizzle-orm";
import { Router, type Request, type RequestHandler, type Response } from "express";
import { db, schema } from "./db/index.ts";
import { ORIGINS } from "./origins.ts";

/** Masa sesi maksimum (jam) sejak login password. Setelah itu wajib login ulang, walau masih aktif. */
export const SESSION_MAX_HOURS = Number(process.env.ADMIN_SESSION_MAX_HOURS || 8);
export const PASSWORD_MIN = 6;

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins: ORIGINS,
  telemetry: { enabled: false },
  database: drizzleAdapter(db, { provider: "mysql", schema }),
  emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: PASSWORD_MIN },
  user: { additionalFields: { role: { type: "string", required: false, defaultValue: "user", input: false } } },
  session: {
    // Batas 8 jam diperiksa sendiri (readSession) supaya bisa membedakan "sesi habis" dari "belum login".
    // Baris sesi karena itu disimpan sedikit lebih lama, dan tidak pernah diperpanjang.
    expiresIn: (SESSION_MAX_HOURS + 24) * 3600,
    disableSessionRefresh: true,
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    customRules: { "/sign-in/email": { window: 60, max: 5 }, "/get-session": false },
  },
  advanced: { ipAddress: { ipAddressHeaders: ["x-client-ip"] } },
});

const deny = (res: Response, status: 401 | 403, error: string) => { res.status(status).json({ error }); };

/** superadmin = admin + kelola akun. Akun yang dibuat dari dashboard selalu "admin". */
export const ADMIN_ROLES = ["superadmin", "admin"] as const;
export type Role = (typeof ADMIN_ROLES)[number];

/** Dipasang setelah requireAdmin. */
export const requireSuperadmin: RequestHandler = (_req, res, next) => {
  if (res.locals.role !== "superadmin") return deny(res, 403, "forbidden");
  next();
};

export type SessionState = { status: "ok"; expiresAt: number } | { status: "expired" };

/** Murni (mudah diuji): apakah sesi yang dimulai pada `startedAt` masih berlaku pada `now`? */
export function evaluateSession(startedAt: Date, now: number, maxHours: number): SessionState {
  const expiresAt = startedAt.getTime() + maxHours * 3600_000;
  return now >= expiresAt ? { status: "expired" } : { status: "ok", expiresAt };
}

/** Sesi dari cookie. Sesi yang lewat masa maksimum langsung dihapus. */
async function readSession(req: Request) {
  const found = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
  if (!found) return { status: "missing" as const };
  const state = evaluateSession(new Date(found.session.createdAt), Date.now(), SESSION_MAX_HOURS);
  if (state.status === "expired") {
    await db.delete(schema.session).where(eq(schema.session.id, found.session.id));
    return state;
  }
  return { ...state, user: found.user, session: found.session };
}

/**
 * Hanya user dengan role "admin" (tidak bisa diubah user sendiri) yang belum melewati masa sesi.
 * Karena login memakai cookie, permintaan yang mengubah data juga wajib berasal dari asal yang diizinkan (anti-CSRF).
 */
export const requireAdmin: RequestHandler = async (req, res, next) => {
  const state = await readSession(req);
  if (state.status === "missing") return deny(res, 401, "unauthorized");
  if (state.status === "expired") return deny(res, 401, "session_expired");
  if (!ADMIN_ROLES.includes(state.user.role as Role)) return deny(res, 403, "forbidden");
  if (!["GET", "HEAD"].includes(req.method) && !ORIGINS.includes(req.get("origin") ?? "")) return deny(res, 403, "forbidden");
  res.locals.role = state.user.role;
  res.locals.email = state.user.email;
  res.locals.userId = state.user.id;
  res.locals.sessionId = state.session.id;
  res.locals.sessionExpiresAt = state.expiresAt;
  next();
};

const handler = toNodeHandler(auth);
const forward: RequestHandler = async (req, res) => {
  // IP asli untuk rate limit. Nilai kiriman pengunjung selalu ditimpa.
  req.headers["x-client-ip"] = req.ip ?? "";
  await handler(req, res);
};
/** Sesi yang sudah lewat batas tidak boleh dipakai untuk apa pun selain keluar. */
const notExpired: RequestHandler = async (req, res, next) => {
  if ((await readSession(req)).status === "expired") return deny(res, 401, "session_expired");
  next();
};

/** Hanya endpoint auth yang dipakai dashboard. Pendaftaran dan lainnya tidak dibuka. */
export const authRoutes = Router();
authRoutes.post("/sign-in/email", forward);
authRoutes.post("/sign-out", forward);
authRoutes.get("/get-session", forward);
authRoutes.post("/revoke-sessions", notExpired, forward);
