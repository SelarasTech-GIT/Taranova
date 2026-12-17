/** Asal yang diizinkan: CORS_ORIGINS (dipisah koma) + FRONTEND_URL. Spasi dan "/" di akhir diabaikan. */
export const ORIGINS = [...(process.env.CORS_ORIGINS ?? "http://localhost:3000").split(","), process.env.FRONTEND_URL ?? ""]
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);
