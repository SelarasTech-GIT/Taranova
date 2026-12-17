/** Alamat API dilihat dari browser. Kosong = domain yang sama dengan situs. */
export const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
/** Alamat API dilihat dari server Next.js (di Docker: jaringan internal). Hanya dipakai di server. */
export const API_INTERNAL = process.env.API_INTERNAL_URL || API || "http://localhost:4000";
