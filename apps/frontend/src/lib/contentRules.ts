/**
 * Aturan konten yang dipakai editor admin dan situs:
 *  - field terkunci (link, nama brand, teknis): tidak tampil di editor, situs selalu memakai nilai dari kode;
 *  - data bersama DE/EN: gambar, logo, nama resmi, email, telepon;
 *  - daftar yang berisi gambar: tambah/hapus/urutan ikut di kedua bahasa (dicocokkan lewat `id`).
 */
export type J = string | number | boolean | null | J[] | { [k: string]: J };
type Obj = { [k: string]: J };

const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v);

/** Objek gambar = hanya berisi hint/src/alt (dan id bila item daftar). Objek lain yang punya "hint" (mis. blok video) bukan gambar. */
export const isImage = (v: unknown): v is Obj =>
  isObj(v) && typeof v.hint === "string" && Object.keys(v).every((k) => ["hint", "src", "alt", "id"].includes(k));

export const hasImage = (v: unknown): boolean =>
  isImage(v) || (Array.isArray(v) ? v.some(hasImage) : isObj(v) && Object.values(v).some(hasImage));

/** Field yang selalu diambil dari kode (tidak bisa diubah lewat dashboard). Jalur: section.kolom */
export const LOCKED: Record<string, string[]> = {
  site: ["name", "nav", "legalLinks", "formUrl"],
  hero: ["primaryCta", "secondaryCta"],
};

/** Sama di DE dan EN. */
export const SHARED = new Set(["site.legalName", "site.email", "site.phone", "site.logo", "references.video.url", "references.video.file"]);

/** Disembunyikan dari editor (jalur memakai [] untuk isi daftar, * untuk satu kunci apa pun). */
const HIDDEN = [
  ...Object.entries(LOCKED).flatMap(([s, keys]) => keys.map((k) => `${s}.${k}`)),
  "process.steps[].icon",
  "legal.*.sections[].kind",
  "site.logo.alt",
  // Kartu Roles hanya memakai image + label. Kolom lama (diagram teks) mungkin masih ada di data lama.
  "roles.cards[].from", "roles.cards[].flow", "roles.cards[].to", "roles.cards[].toStyle", "roles.cards[].note",
  "roles.cards[].image.alt",
].map((p) => new RegExp(`^${p.replace(/[.[\]]/g, "\\$&").replace(/\*/g, "[^.]+")}$`));

export const isHidden = (path: string) => path.endsWith(".id") || path.endsWith(".hint") && !path.startsWith("references.video") || HIDDEN.some((r) => r.test(path));

/** Situs: field terkunci selalu dari kode. */
export function applyLocked<T extends Record<string, unknown>>(content: T, defaults: T): T {
  const out: Record<string, unknown> = { ...content };
  for (const [section, keys] of Object.entries(LOCKED)) {
    const d = defaults[section] as Record<string, unknown>;
    out[section] = { ...(content[section] as object), ...Object.fromEntries(keys.map((k) => [k, d[k]])) };
  }
  return out as T;
}

const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Math.random()).slice(2));

/** Beri `id` pada item daftar bergambar yang belum punya. Item lama memakai nomor urut (sama di kedua bahasa). */
export function ensureIds(v: J): J {
  if (Array.isArray(v)) {
    const withImages = v.some(hasImage);
    return v.map((x, i) => {
      const y = ensureIds(x);
      return withImages && isObj(y) && typeof y.id !== "string" ? { ...y, id: String(i) } : y;
    });
  }
  if (isObj(v)) return Object.fromEntries(Object.entries(v as Obj).map(([k, x]) => [k, ensureIds(x)])) as Obj;
  return v;
}

/** Item baru yang kosong dengan bentuk sama; gambar tanpa foto (label placeholder dipertahankan). */
export function blankLike(v: J): J {
  if (typeof v === "string") return "";
  if (typeof v === "number") return 0;
  if (typeof v === "boolean") return false;
  if (Array.isArray(v)) return [];
  if (isImage(v)) { const rest: Obj = { ...v, alt: "" }; delete rest.src; return rest; }
  if (isObj(v)) return Object.fromEntries(Object.entries(v as Obj).map(([k, x]) => [k, k === "icon" || k === "id" ? x : blankLike(x)])) as Obj;
  return null;
}

/** Item baru untuk ditambahkan ke daftar (dengan id baru bila daftar bergambar). */
export function newItem(list: J[]): J {
  const last = list[list.length - 1];
  const item = last === undefined ? "" : blankLike(last);
  return isObj(item) && list.some(hasImage) ? { ...item, id: newId() } : item;
}

/**
 * Versi bahasa lain setelah `edited` disimpan: teks bahasa lain dipertahankan,
 * data bersama (gambar, logo, nama resmi, email, telepon) dan susunan daftar bergambar disamakan.
 */
export function syncShared(edited: J, other: J | undefined, path: string): J {
  if (SHARED.has(path)) return structuredClone(edited);
  if (isImage(edited)) {
    const base: Obj = isImage(other) ? { ...other } : { ...edited };
    if (typeof edited.src === "string" && edited.src) base.src = edited.src; else delete base.src;
    if (typeof edited.id === "string") base.id = edited.id;
    return base;
  }
  if (Array.isArray(edited)) {
    if (!edited.some(hasImage)) return other === undefined ? structuredClone(edited) : other;
    const others = Array.isArray(other) ? (ensureIds(other) as J[]) : [];
    return edited.map((item) => {
      const id = isObj(item) ? item.id : undefined;
      const match = others.find((o) => isObj(o) && o.id === id);
      return syncShared(item, match ?? blankLike(item), `${path}[]`);
    });
  }
  if (isObj(edited)) {
    const base: Obj = isObj(other) ? { ...other } : {};
    for (const [k, v] of Object.entries(edited)) {
      const p = `${path}.${k}`;
      if (k === "id") base[k] = v;
      else if (SHARED.has(p) || hasImage(v) || [...SHARED].some((s) => s.startsWith(`${p}.`))) base[k] = syncShared(v, base[k], p);
      else if (!(k in base)) base[k] = structuredClone(v);
    }
    return base;
  }
  return other === undefined ? edited : other;
}
