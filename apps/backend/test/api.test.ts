/**
 * Tes perilaku API terhadap server yang sedang berjalan dengan DATABASE KOSONG khusus uji.
 * Env: TEST_BASE_URL, TEST_ORIGIN (asal yang diizinkan), DATABASE_URL, BETTER_AUTH_SECRET.
 * Server dijalankan dengan TRUST_PROXY=1 agar tiap login bisa datang dari IP berbeda.
 */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import mysql from "mysql2/promise";

const BASE = process.env.TEST_BASE_URL ?? "http://localhost:4000";
const ORIGIN = process.env.TEST_ORIGIN ?? "http://localhost:3000";
const PASSWORD = "uji-sandi-panjang-123";
const run = Date.now();
const emails = { admin: `admin-${run}@example.com`, user: `user-${run}@example.com`, expired: `expired-${run}@example.com` };
let admin: Record<string, string>, user: Record<string, string>, expired: Record<string, string>;
let db: mysql.Connection;

async function api(path: string, init: { method?: string; body?: unknown; raw?: string | FormData; headers?: Record<string, string> } = {}) {
  const h: Record<string, string> = { Origin: ORIGIN, ...init.headers };
  let body = init.raw;
  if (init.body !== undefined) { body = JSON.stringify(init.body); h["Content-Type"] = "application/json"; }
  const r = await fetch(`${BASE}${path}`, { method: init.method ?? "GET", headers: h, body });
  const text = await r.text();
  let json: any = null;
  try { json = JSON.parse(text); } catch { /* bukan JSON */ }
  return { status: r.status, headers: r.headers, json, text };
}

let ip = 0;
const nextIp = () => `10.${(run % 200) + 1}.${Math.floor(ip / 250)}.${(ip++ % 250) + 1}`;
const signIn = (email: string, password = PASSWORD, extra: Record<string, string> = {}) =>
  api("/api/auth/sign-in/email", { method: "POST", body: { email, password }, headers: { "X-Forwarded-For": nextIp(), ...extra } });

async function cookieFor(email: string, password = PASSWORD) {
  const r = await signIn(email, password);
  assert.equal(r.status, 200, r.text);
  return { Cookie: r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ") };
}

const cli = (command: string, email: string, password: string) =>
  execFileSync("npx", ["tsx", "src/cli/admin.ts", command, email], { env: { ...process.env, NEW_ADMIN_PASSWORD: password }, stdio: "pipe" }).toString();

before(async () => {
  db = await mysql.createConnection({ uri: process.env.DATABASE_URL!, timezone: "Z" });
  for (const email of Object.values(emails)) cli("create", email, PASSWORD);
  await db.query("update user set role = 'user' where email = ?", [emails.user]);
  admin = await cookieFor(emails.admin);
  user = await cookieFor(emails.user);
  expired = await cookieFor(emails.expired);
  await db.query("update session s join user u on u.id = s.user_id set s.created_at = s.created_at - interval 9 hour where u.email = ?", [emails.expired]);
});

after(async () => {
  await db.query("delete from user where email in (?)", [Object.values(emails)]);
  await db.query("delete from site_content");
  await db.end();
});

const png = new Uint8Array(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpltwAAAABJRU5ErkJggg==", "base64"));
const fileForm = (bytes: Uint8Array | string, name: string, type: string, field = "file") => {
  const f = new FormData();
  f.set(field, new File([bytes as BlobPart], name, { type }));
  return f;
};
const enquiry = (extra: Record<string, unknown> = {}) => ({ company: "Test GmbH", contact: "Erika Muster", email: "test@example.com", consent: true, ...extra });

test("health, 404, CORS", async () => {
  const h = await api("/api/health");
  assert.deepEqual(h.json, { ok: true });
  assert.equal(h.headers.get("access-control-allow-origin"), ORIGIN);
  assert.equal((await api("/api/health", { headers: { Origin: "https://evil.example" } })).headers.get("access-control-allow-origin"), null);
  const pre = await api("/api/admin/me", { method: "OPTIONS", headers: { "Access-Control-Request-Method": "PUT" } });
  assert.equal(pre.status, 204);
  assert.match(pre.headers.get("access-control-allow-methods") ?? "", /PUT/);
  assert.equal((await api("/api/nope")).status, 404);
});

test("tanpa login 401, bukan admin 403, sesi lewat batas session_expired", async () => {
  for (const [method, path] of [["GET", "/api/admin/users"], ["POST", "/api/admin/users"], ["PUT", "/api/admin/content/hero"], ["GET", "/api/admin/me"], ["GET", "/api/admin/enquiries"], ["PUT", "/api/admin/content/de/hero"], ["POST", "/api/admin/upload"], ["PUT", "/api/admin/password"], ["DELETE", "/api/admin/enquiries/x"]]) {
    const r = await api(path, { method });
    assert.equal(r.status, 401, `${method} ${path}`);
    assert.equal(r.json.error, "unauthorized");
    const u = await api(path, { method, headers: user });
    assert.equal(u.status, 403, `${method} ${path}`);
    assert.equal(u.json.error, "forbidden");
  }
  const e = await api("/api/admin/me", { headers: expired });
  assert.equal(e.status, 401);
  assert.equal(e.json.error, "session_expired");
  assert.equal((await api("/api/admin/me", { headers: expired })).status, 401, "sesi sudah dihapus");
});

test("me", async () => {
  const r = await api("/api/admin/me", { headers: admin });
  assert.equal(r.status, 200);
  assert.equal(r.json.maxHours, 8);
  assert.equal(r.json.role, "superadmin");
  assert.equal(r.json.email, emails.admin);
  const left = new Date(r.json.expiresAt).getTime() - Date.now();
  assert.ok(left > 0 && left <= 8 * 3600_000);
});

test("konten: validasi, upsert, urutan baca", async () => {
  assert.equal((await api("/api/content/fr")).status, 400);
  assert.equal((await api("/api/admin/content/de/nope", { headers: admin })).status, 400);
  assert.equal((await api("/api/admin/content/de/nope", { method: "PUT", headers: admin, body: {} })).status, 400);
  for (const body of [[1], "teks", null]) {
    assert.equal((await api("/api/admin/content/de/hero", { method: "PUT", headers: admin, body })).status, 400);
  }
  assert.equal((await api("/api/admin/content/de/hero", { method: "PUT", headers: { ...admin, "Content-Type": "application/json" }, raw: "{rusak" })).status, 400);

  const first = { title: "Eins äöü 😀", list: [{ a: 1, b: true }], long: "x".repeat(20000) };
  assert.equal((await api("/api/admin/content/de/hero", { method: "PUT", headers: admin, body: first })).status, 200);
  assert.deepEqual((await api("/api/admin/content/de/hero", { headers: admin })).json, first);
  const second = { title: "Zwei" };
  assert.deepEqual((await api("/api/admin/content/de/hero", { method: "PUT", headers: admin, body: second })).json, { ok: true });
  const pub = await api("/api/content/de");
  assert.equal(pub.headers.get("cache-control"), "no-store");
  assert.deepEqual(pub.json.hero, second);
  assert.equal((await api("/api/content/en")).json.hero, undefined);
  assert.equal((await api("/api/admin/content/en/legal", { headers: admin })).status, 404);
});

test("simpan dua bahasa sekaligus", async () => {
  const put = (body: unknown, key = "team") => api(`/api/admin/content/${key}`, { method: "PUT", headers: admin, body });
  for (const bad of [{}, { fr: {} }, { de: [1] }, { de: "x" }, null]) assert.equal((await put(bad)).status, 400, JSON.stringify(bad));
  assert.equal((await put({ de: {} }, "nope")).status, 400);
  assert.equal((await api("/api/admin/content/team", { method: "PUT", headers: user, body: { de: {} } })).status, 403);
  assert.equal((await put({ de: { t: "Ja" }, en: { t: "Yes" } })).status, 200);
  assert.deepEqual((await api("/api/content/de")).json.team, { t: "Ja" });
  assert.deepEqual((await api("/api/content/en")).json.team, { t: "Yes" });
});

test("kelola akun: hanya superadmin, akun baru langsung aktif sebagai admin", async () => {
  const email = `baru-${run}@example.com`;
  const create = (headers: Record<string, string>, body: unknown) => api("/api/admin/users", { method: "POST", headers, body });
  assert.equal((await create(admin, { name: "Baru", email, password: "12345" })).status, 400);
  assert.equal((await create(admin, { name: "", email, password: "123456" })).status, 400);
  assert.equal((await create(admin, { name: "Baru", email: "bukan-email", password: "123456" })).status, 400);
  const made = await create(admin, { name: "Baru", email: email.toUpperCase(), password: "123456", role: "superadmin" });
  assert.equal(made.status, 201, made.text);
  assert.equal((await create(admin, { name: "Lagi", email, password: "123456" })).status, 409);

  const list = (await api("/api/admin/users", { headers: admin })).json as any[];
  const row = list.find((u) => u.email === email);
  assert.equal(row.role, "admin", "role tidak bisa dipilih");
  assert.equal(row.name, "Baru");
  assert.equal("password" in row, false);

  const plain = await cookieFor(email, "123456");
  assert.equal((await api("/api/admin/me", { headers: plain })).json.role, "admin");
  assert.equal((await api("/api/admin/enquiries", { headers: plain })).status, 200);
  assert.equal((await api("/api/admin/users", { headers: plain })).status, 403);
  assert.equal((await create(plain, { name: "X", email: `x-${run}@example.com`, password: "123456" })).status, 403);
  assert.equal((await api(`/api/admin/users/${row.id}`, { method: "DELETE", headers: plain })).status, 403);

  assert.ok(list.every((u) => u.role === "admin"), "superadmin tidak tampil di daftar");
  const idOf = async (mail: string) => ((await db.query("select id from user where email = ?", [mail]))[0] as { id: string }[])[0].id;
  const me = { id: await idOf(emails.admin) };
  assert.equal((await api(`/api/admin/users/${me.id}`, { method: "DELETE", headers: admin })).status, 400, "tidak bisa hapus diri sendiri");
  const other = { id: await idOf(emails.expired) };
  assert.equal((await api(`/api/admin/users/${other.id}`, { method: "DELETE", headers: admin })).status, 403, "superadmin lain tidak bisa dihapus");
  assert.equal((await api("/api/admin/users/tidak-ada", { method: "DELETE", headers: admin })).status, 404);
  assert.equal((await api(`/api/admin/users/${row.id}`, { method: "DELETE", headers: admin })).status, 200);
  assert.equal((await api("/api/admin/me", { headers: plain })).status, 401, "sesi akun yang dihapus ikut mati");
  assert.equal((await signIn(email, "123456")).status, 401);
});

test("enquiry: validasi, honeypot, CRUD", async () => {
  const count = async () => (await api("/api/admin/enquiries", { headers: admin })).json.length as number;
  const before = await count();
  const bad = await api("/api/enquiry", { method: "POST", body: enquiry({ consent: false, email: "x" }) });
  assert.equal(bad.status, 400);
  assert.ok(bad.json.issues.consent && bad.json.issues.email);
  assert.equal((await api("/api/enquiry", { method: "POST", raw: "{rusak", headers: { "Content-Type": "application/json" } })).status, 400);
  const bot = await api("/api/enquiry", { method: "POST", body: enquiry({ website: "spam" }) });
  assert.equal(bot.status, 200);
  assert.equal(await count(), before);

  assert.equal((await api("/api/enquiry", { method: "POST", body: enquiry({ company: "Neu ÄG", message: "Zeile 1\nZeile 2", start: "08/2027", phone: "" }) })).status, 201);
  const [row] = (await api("/api/admin/enquiries", { headers: admin })).json;
  assert.equal(row.company, "Neu ÄG");
  assert.equal(row.startDate, "08/2027");
  assert.equal(row.phone, null);
  assert.equal(row.handled, false);
  assert.ok(Math.abs(Date.now() - new Date(row.createdAt).getTime()) < 60_000, `createdAt ${row.createdAt}`);

  assert.equal((await api("/api/admin/enquiries/bukan-uuid", { method: "PATCH", headers: admin, body: { handled: true } })).status, 400);
  assert.equal((await api("/api/admin/enquiries/bukan-uuid", { method: "DELETE", headers: admin })).status, 400);
  assert.equal((await api(`/api/admin/enquiries/${row.id}`, { method: "PATCH", headers: admin, body: { handled: "ya" } })).status, 400);
  assert.equal((await api(`/api/admin/enquiries/${row.id}`, { method: "PATCH", headers: admin, body: { handled: true } })).status, 200);
  assert.equal((await api("/api/admin/enquiries", { headers: admin })).json[0].handled, true);
  assert.equal((await api(`/api/admin/enquiries/${row.id}`, { method: "DELETE", headers: admin })).status, 200);
  assert.equal(await count(), before);
});

test("40 permintaan serentak", async () => {
  const jobs = Array.from({ length: 40 }, (_, i) => [
    () => api("/api/admin/content/en/team", { method: "PUT", headers: admin, body: { n: i } }),
    () => api("/api/content/en"),
    () => api("/api/enquiry", { method: "POST", body: enquiry({ company: `Serentak ${i}` }) }),
    () => api("/api/admin/enquiries", { headers: admin }),
  ][i % 4]());
  const results = await Promise.all(jobs);
  assert.deepEqual(results.filter((r) => r.status >= 300), []);
  const rows = (await api("/api/admin/enquiries", { headers: admin })).json.filter((r: any) => r.company.startsWith("Serentak "));
  assert.equal(rows.length, 10);
  await Promise.all(rows.map((r: any) => api(`/api/admin/enquiries/${r.id}`, { method: "DELETE", headers: admin })));
});

test("upload", async () => {
  const send = (raw: FormData | string) => api("/api/admin/upload", { method: "POST", headers: admin, raw });
  assert.equal((await send("bukan form")).status, 400);
  assert.equal((await send(fileForm(png, "a.png", "image/png", "lain"))).status, 400);
  assert.equal((await send(fileForm("<?php echo 1;", "a.png", "image/png"))).status, 400);
  assert.equal((await send(fileForm('<svg xmlns="http://www.w3.org/2000/svg"/>', "a.svg", "image/svg+xml"))).status, 400);
  const big = new Uint8Array(4 * 1024 * 1024 + 1); big.set(png);
  assert.equal((await send(fileForm(big, "big.png", "image/png"))).status, 413);
  const huge = new Uint8Array(8 * 1024 * 1024); huge.set(png);
  assert.equal((await send(fileForm(huge, "huge.png", "image/png")).catch(() => ({ status: 413 }))).status, 413);
  const ok = await send(fileForm(png, "../../nama.exe", "text/plain"));
  assert.equal(ok.status, 201, ok.text);
  assert.match(ok.json.url, /^\/uploads\/\d{4}\/[0-9a-f-]{36}\.png$/);

  const file = await fetch(`${BASE}${ok.json.url}`);
  assert.equal(file.status, 200);
  assert.deepEqual(new Uint8Array(await file.arrayBuffer()), png);
  assert.equal(file.headers.get("content-type"), "image/png");
  assert.equal(file.headers.get("x-content-type-options"), "nosniff");
  for (const path of ["/uploads/", "/uploads/..%2fpackage.json", "/uploads/%2e%2e/package.json", "/uploads/tidak-ada.png"]) {
    assert.equal((await api(path)).status >= 400, true, path);
  }
});

test("upload video: MP4/WebM dari isi file, batas ukuran, bisa diputar sebagian (Range)", async () => {
  const send = (raw: FormData) => api("/api/admin/upload-video", { method: "POST", headers: admin, raw });
  const mp4 = new Uint8Array(4096); mp4.set([0, 0, 0, 0x20, ...Buffer.from("ftypisom")]);
  const webm = new Uint8Array(2048); webm.set([0x1a, 0x45, 0xdf, 0xa3]);
  assert.equal((await api("/api/admin/upload-video", { method: "POST", raw: fileForm(mp4, "a.mp4", "video/mp4") })).status, 401);
  assert.equal((await api("/api/admin/upload-video", { method: "POST", headers: user, raw: fileForm(mp4, "a.mp4", "video/mp4") })).status, 403);
  assert.equal((await send(fileForm("bukan video", "a.mp4", "video/mp4"))).status, 400);
  assert.equal((await send(fileForm(png, "a.mp4", "video/mp4"))).status, 400, "gambar bukan video");
  const avif = new Uint8Array(64); avif.set([0, 0, 0, 0x20, ...Buffer.from("ftypavif")]);
  assert.equal((await send(fileForm(avif, "a.mp4", "video/mp4"))).status, 400);
  const max = Number(process.env.TEST_VIDEO_MAX_MB ?? 1) * 1024 * 1024;
  const big = new Uint8Array(max + 1); big.set(mp4.subarray(0, 16));
  assert.equal((await send(fileForm(big, "big.mp4", "video/mp4"))).status, 413);
  const ok = await send(fileForm(mp4, "film.mov", "application/octet-stream"));
  assert.equal(ok.status, 201, ok.text);
  assert.match(ok.json.url, /^\/uploads\/\d{4}\/[0-9a-f-]{36}\.mp4$/);
  assert.match((await send(fileForm(webm, "a.webm", "video/webm"))).json.url, /\.webm$/);
  const part = await fetch(`${BASE}${ok.json.url}`, { headers: { Range: "bytes=0-99" } });
  assert.equal(part.status, 206);
  assert.equal(part.headers.get("content-type"), "video/mp4");
  assert.equal((await part.arrayBuffer()).byteLength, 100);
  assert.equal((await api("/uploads/.tmp/")).status >= 400, true, "folder sementara tidak disajikan");
  // gambar tetap lewat /api/admin/upload saja
  assert.equal((await api("/api/admin/upload", { method: "POST", headers: admin, raw: fileForm(mp4, "a.mp4", "video/mp4") })).status, 400);
});

test("cookie aman, pendaftaran tertutup, hanya endpoint yang dipakai", async () => {
  const r = await signIn(emails.admin);
  const cookie = r.headers.getSetCookie().join("\n");
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Lax/i);
  assert.equal(r.headers.get("access-control-allow-credentials"), "true");
  assert.equal((await signIn(emails.admin, "salah-salah-123")).status, 401);
  for (const path of ["/api/auth/sign-up/email", "/api/auth/change-password", "/api/auth/update-user", "/api/auth/request-password-reset"]) {
    assert.equal((await api(path, { method: "POST", body: { email: "baru@example.com", password: PASSWORD, name: "x" } })).status, 404, path);
  }
  assert.equal((await signIn(emails.admin, PASSWORD, { Origin: "https://evil.example", Cookie: admin.Cookie })).status, 403);
});

test("anti-CSRF: perubahan data dengan cookie wajib dari asal yang diizinkan", async () => {
  const evil = await api("/api/admin/content/de/hero", { method: "PUT", headers: { ...admin, Origin: "https://evil.example" }, body: { title: "x" } });
  assert.equal(evil.status, 403);
  const none = await api("/api/admin/content/de/hero", { method: "PUT", headers: { ...admin, Origin: "" }, body: { title: "x" } });
  assert.equal(none.status, 403);
});

test("ganti password dan keluar di semua perangkat", async () => {
  const other = await cookieFor(emails.admin);
  const change = (password: string) => api("/api/admin/password", { method: "PUT", headers: admin, body: { password } });
  assert.equal((await change("12345")).status, 400);
  assert.equal((await change("sandi-baru-sekali-456")).status, 200);
  assert.equal((await api("/api/admin/me", { headers: admin })).status, 200, "sesi sendiri tetap hidup");
  assert.equal((await api("/api/admin/me", { headers: other })).status, 401, "sesi lain dicabut");
  assert.equal((await signIn(emails.admin)).status, 401);
  const second = await cookieFor(emails.admin, "sandi-baru-sekali-456");

  assert.equal((await api("/api/auth/revoke-sessions", { method: "POST", headers: second, body: {} })).status, 200);
  assert.equal((await api("/api/admin/me", { headers: second })).status, 401);
  assert.equal((await api("/api/admin/me", { headers: admin })).status, 401);

  assert.match(cli("reset", emails.admin, PASSWORD), /Password diganti/);
  admin = await cookieFor(emails.admin);
  assert.throws(() => cli("create", emails.admin, PASSWORD));
  assert.throws(() => cli("reset", emails.admin, "12345"));
});

test("keluar mematikan sesi", async () => {
  const c = await cookieFor(emails.admin);
  assert.equal((await api("/api/auth/sign-out", { method: "POST", headers: c, body: {} })).status, 200);
  assert.equal((await api("/api/admin/me", { headers: c })).status, 401);
});

test("rate limit login tidak bisa diakali dengan header palsu", async () => {
  const from = nextIp();
  const statuses: number[] = [];
  for (let i = 0; i < 8; i++) {
    statuses.push((await signIn(emails.admin, "salah-salah-123", { "X-Forwarded-For": `1.2.3.${i}, ${from}`, "X-Client-Ip": `9.9.9.${i}` })).status);
  }
  assert.deepEqual(statuses, [401, 401, 401, 401, 401, 429, 429, 429]);
  assert.equal((await signIn(emails.admin)).status, 200, "IP lain tidak ikut kena");
});
