import { Router } from "express";
import { requireAdmin, SESSION_MAX_HOURS } from "../auth.ts";

export const me = Router();
me.use(requireAdmin);

// Dipakai dashboard untuk menampilkan dan menjadwalkan logout otomatis di akhir masa sesi.
me.get("/", (_req, res) => {
  res.json({
    expiresAt: new Date(res.locals.sessionExpiresAt).toISOString(), maxHours: SESSION_MAX_HOURS,
    role: res.locals.role, email: res.locals.email,
  });
});
