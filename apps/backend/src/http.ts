import express, { type RequestHandler } from "express";

const parse = express.json({ type: () => true, limit: "1mb", strict: false });

/** Baca badan permintaan sebagai JSON. JSON rusak menjadi `null`, lalu ditolak oleh validasi route. */
export const jsonBody: RequestHandler = (req, res, next) => {
  parse(req, res, (err?: unknown) => {
    if (err) {
      if ((err as { type?: string }).type === "entity.too.large") {
        res.status(413).json({ error: "request too large" });
        return;
      }
      req.body = null;
    }
    next();
  });
};
