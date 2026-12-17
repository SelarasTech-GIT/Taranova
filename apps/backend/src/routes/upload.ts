import { Router, type RequestHandler } from "express";
import multer from "multer";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { requireAdmin } from "../auth.ts";
import { UPLOAD_DIR, UPLOAD_URL } from "../uploads.ts";

export const MAX_BYTES = 4 * 1024 * 1024;

/** Jenis gambar ditentukan dari ISI file (magic bytes), bukan dari header yang bisa dipalsukan. SVG sengaja tidak diizinkan. */
export function sniffImage(b: Uint8Array): { type: string; ext: string } | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { type: "image/jpeg", ext: "jpg" };
  if (b.length >= 8 && b[0] === 0x89 && ascii(1, 4) === "PNG" && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return { type: "image/png", ext: "png" };
  if (b.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { type: "image/webp", ext: "webp" };
  if (b.length >= 12 && ascii(4, 8) === "ftyp" && ["avif", "avis"].includes(ascii(8, 12))) return { type: "image/avif", ext: "avif" };
  return null;
}

const TOO_LARGE = { error: "file too large (max 4 MB)" };
const form = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_BYTES, files: 1, fields: 5, parts: 6 } }).single("file");

const readFile: RequestHandler = (req, res, next) => {
  if (Number(req.get("content-length") ?? 0) > MAX_BYTES + 64 * 1024) return void res.status(413).json(TOO_LARGE);
  form(req, res, (err?: unknown) => {
    if (!err) return next();
    if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") return void res.status(413).json(TOO_LARGE);
    res.status(400).json({ error: "file required" });
  });
};

export const upload = Router();
upload.use(requireAdmin);
upload.post("/", readFile, async (req, res) => {
  const file = req.file;
  if (!file) return void res.status(400).json({ error: "file required" });
  const kind = sniffImage(file.buffer);
  if (!kind) return void res.status(400).json({ error: "unsupported image (use JPG, PNG, WebP or AVIF)" });
  const year = String(new Date().getFullYear());
  const name = `${crypto.randomUUID()}.${kind.ext}`;
  await mkdir(join(UPLOAD_DIR, year), { recursive: true });
  await writeFile(join(UPLOAD_DIR, year, name), file.buffer, { flag: "wx" });
  // Alamat relatif: tetap berlaku walau domain diganti. Frontend meneruskan /uploads/* ke API ini.
  res.status(201).json({ url: `${UPLOAD_URL}/${year}/${name}` });
});
