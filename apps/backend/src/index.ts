import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import { authRoutes } from "./auth.ts";
import { ORIGINS } from "./origins.ts";
import { password } from "./routes/password.ts";
import { users } from "./routes/users.ts";
import { videoUpload } from "./routes/videoUpload.ts";
import { serveUploads, UPLOAD_URL } from "./uploads.ts";
import { adminContent, publicContent } from "./routes/content.ts";
import { adminEnquiry, publicEnquiry } from "./routes/enquiry.ts";
import { upload } from "./routes/upload.ts";
import { me } from "./routes/me.ts";

export const app = express();
app.disable("x-powered-by");
// Jumlah proxy tepercaya di depan API (Caddy = 1), untuk membaca IP pengunjung.
app.set("trust proxy", Number(process.env.TRUST_PROXY || 0));

app.use("/api", cors({
  origin: ORIGINS,
  credentials: true,
  allowedHeaders: ["Content-Type"],
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
}));

app.get("/api/health", (_req, res) => { res.json({ ok: true }); });
app.use(UPLOAD_URL, serveUploads);
app.use("/api/auth", authRoutes);
app.use("/api/content", publicContent);
app.use("/api/enquiry", publicEnquiry);
app.use("/api/admin/content", adminContent);
app.use("/api/admin/enquiries", adminEnquiry);
app.use("/api/admin/upload-video", videoUpload);
app.use("/api/admin/upload", upload);
app.use("/api/admin/me", me);
app.use("/api/admin/password", password);
app.use("/api/admin/users", users);

app.use((_req, res) => { res.status(404).type("text").send("404 Not Found"); });

const onError: ErrorRequestHandler = (e, _req, res, next) => {
  if (res.headersSent) return next(e);
  const status = typeof e?.status === "number" && e.status >= 400 && e.status < 500 ? e.status : 500;
  if (status === 500) console.error(e);
  res.status(status).json({ error: status === 500 ? "server error" : "bad request" });
};
app.use(onError);
