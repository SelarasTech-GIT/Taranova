import express from "express";
import { resolve } from "node:path";

/** Folder penyimpanan gambar (di Docker: volume). */
export const UPLOAD_DIR = resolve(process.env.UPLOAD_DIR || "uploads");
export const UPLOAD_URL = "/uploads";

/** Sajikan gambar. Nama file acak dan tidak pernah ditimpa, jadi boleh di-cache lama. */
export const serveUploads = express.static(UPLOAD_DIR, {
  index: false,
  redirect: false,
  dotfiles: "ignore",
  immutable: true,
  maxAge: "365d",
  setHeaders: (res) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Security-Policy", "default-src 'none'");
  },
});
