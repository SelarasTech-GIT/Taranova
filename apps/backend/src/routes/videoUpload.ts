import { Router, type RequestHandler } from "express";
import multer from "multer";
import { mkdir, open, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { requireAdmin } from "../auth.ts";
import { UPLOAD_DIR, UPLOAD_URL } from "../uploads.ts";

/** Batas ukuran video (MB). Bawaan 100. */
export const VIDEO_MAX_BYTES = Number(process.env.VIDEO_MAX_MB || 100) * 1024 * 1024;

const MP4_BRANDS = ["isom", "iso2", "iso4", "iso5", "iso6", "mp41", "mp42", "avc1", "M4V ", "dash", "MSNV"];

/** Jenis video dari ISI file: MP4 (ftyp dengan brand video) atau WebM. */
export function sniffVideo(b: Uint8Array): { type: string; ext: string } | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (b.length >= 12 && ascii(4, 8) === "ftyp" && MP4_BRANDS.includes(ascii(8, 12))) return { type: "video/mp4", ext: "mp4" };
  if (b.length >= 4 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return { type: "video/webm", ext: "webm" };
  return null;
}

const TMP = join(UPLOAD_DIR, ".tmp");
const tooLarge = () => ({ error: `file too large (max ${Math.round(VIDEO_MAX_BYTES / 1024 / 1024)} MB)` });

// Video besar ditulis ke disk sementara (folder tersembunyi, tidak disajikan), bukan ke memori.
const form = multer({
  storage: multer.diskStorage({ destination: (_req, _file, cb) => { mkdir(TMP, { recursive: true }).then(() => cb(null, TMP), (e) => cb(e, TMP)); } }),
  limits: { fileSize: VIDEO_MAX_BYTES, files: 1, fields: 5, parts: 6 },
}).single("file");

const readFile: RequestHandler = (req, res, next) => {
  if (Number(req.get("content-length") ?? 0) > VIDEO_MAX_BYTES + 64 * 1024) return void res.status(413).json(tooLarge());
  form(req, res, (err?: unknown) => {
    if (!err) return next();
    if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") return void res.status(413).json(tooLarge());
    res.status(400).json({ error: "file required" });
  });
};

export const videoUpload = Router();
videoUpload.use(requireAdmin);
videoUpload.post("/", readFile, async (req, res) => {
  const file = req.file;
  if (!file) return void res.status(400).json({ error: "file required" });
  try {
    const head = new Uint8Array(16);
    const fh = await open(file.path, "r");
    await fh.read(head, 0, 16, 0).finally(() => fh.close());
    const kind = sniffVideo(head);
    if (!kind) return void res.status(400).json({ error: "unsupported video (use MP4 or WebM)" });
    const year = String(new Date().getFullYear());
    const name = `${crypto.randomUUID()}.${kind.ext}`;
    await mkdir(join(UPLOAD_DIR, year), { recursive: true });
    await rename(file.path, join(UPLOAD_DIR, year, name));
    res.status(201).json({ url: `${UPLOAD_URL}/${year}/${name}` });
  } finally {
    await rm(file.path, { force: true }); // file sementara selalu dibersihkan (sudah dipindah = tidak ada lagi)
  }
});
