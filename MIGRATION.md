# Panduan & checklist migrasi tech stack: Taranova Group

Source code akan diserahkan ke client dan **dipasang di server milik client**. Tampilan dan fitur harus sama, tanpa ketergantungan pada Supabase, Vercel, atau akun pribadi, dan **tanpa sisa kode stack lama**.

| Lapisan | Sekarang | Target |
|---|---|---|
| Frontend | Next.js + React + TypeScript + Tailwind | Tetap |
| Backend | Hono di Vercel | Express + TypeScript |
| Database | Supabase Postgres | MySQL 8 |
| ORM | Drizzle (pg) | Drizzle (mysql2) |
| Login | Supabase Auth | Better Auth |
| Gambar | Supabase Storage | Folder di server (volume) |
| Email (opsional) | Resend | SMTP client |
| Deploy | Vercel | Docker Compose + Caddy (HTTPS) |

Asumsi: server Linux dan Docker boleh dipasang. Kalau tidak, berhenti dan tanyakan.

## Aturan kerja
- Kerjakan hanya di repo baru. Jangan mengubah proyek lama, repo GitHub lama, atau Vercel.
- Supabase lama **hanya boleh dibaca**.
- Baca `apps/frontend/AGENTS.md` dan `node_modules/next/dist/docs/` sebelum mengubah kode Next.js (`cacheComponents`, `'use cache'`).
- Cek dokumentasi terbaru Express, Better Auth, dan Drizzle MySQL.
- Rahasia hanya di `.env`, tidak di-commit dan tidak ditampilkan.
- Satu tahap, uji, commit. Jangan push tanpa diminta.

## Perilaku yang harus dipertahankan

| Endpoint | Akses | Catatan |
|---|---|---|
| `GET /api/health` | publik | `{ok:true}` |
| `GET /api/content/:locale` | publik | `de`/`en`, `Cache-Control: no-store` |
| `GET`, `PUT /api/admin/content/:locale/:key` | admin | key: site, hero, services, team, process, roles, requirements, references, contact, enquiryPage, legal. Setelah PUT panggil `/api/revalidate` |
| `POST /api/enquiry` | publik | Zod, honeypot `website`, `consent` wajib, 201 |
| `GET`, `PATCH`, `DELETE /api/admin/enquiries[/:id]` | admin | id bukan UUID: 400 |
| `POST /api/admin/upload` | admin | field `file`, respons `{url}` |
| `GET /api/admin/me` | admin | `{expiresAt, maxHours}` |

- Tanpa pendaftaran publik. Tanpa sesi: 401. Bukan admin: 403. **Tanpa MFA.**
- Sesi maksimal 8 jam sejak login (`ADMIN_SESSION_MAX_HOURS`), tidak diperpanjang. Lewat batas: 401 `session_expired`.
- Idle logout 30 menit, ganti password (min 12, huruf dan angka), keluar di semua perangkat, rate limit login.
- CORS hanya `CORS_ORIGINS` dan `FRONTEND_URL`.
- Upload: jenis dari isi file (JPG, PNG, WebP, AVIF), SVG ditolak, maksimal 4 MB, nama acak.
- Header keamanan di `next.config.ts` tetap ada.
- `/` Jerman, `/en` Inggris, 6 halaman legal. `lib/orderLike.ts` tetap dipakai (MySQL juga tidak menjaga urutan kunci JSON).
- Admin: editor section, upload, daftar enquiry + **Export to Excel**, tab Account. Kartu Roles: gambar + label.

## Checklist

### 0. Persiapan
- [ ] Jawaban client: domain, versi Linux, MySQL/web server yang sudah ada, SMTP, perawat server
- [ ] Catat data lama: jumlah section per bahasa, jumlah enquiry, jumlah file gambar
- [ ] Hasil build dan lint sebelum diubah: bersih

### 1. Express
- [ ] Route dan middleware dipindah, alamat API sama
- [ ] Script `build` dan `start` untuk produksi
- [ ] Semua endpoint diuji

### 2. MySQL
- [ ] Skema `mysqlTable`, migrasi tersimpan di repo
- [ ] Driver `mysql2`, MySQL lewat Docker
- [ ] Upsert konten dan CRUD enquiry diuji, termasuk 40 permintaan serentak

### 3. Better Auth
- [ ] Server, klien, dan tabel auth
- [ ] Skrip buat admin dan reset password
- [ ] 401/403, sesi kedaluwarsa, ganti password, rate limit diuji

### 4. Gambar
- [ ] Disimpan di volume, disajikan dengan `nosniff`
- [ ] File palsu, SVG, dan terlalu besar ditolak
- [ ] `images.remotePatterns` dan CSP memakai domain sendiri

### 5. Pindah data (`tools/migrate-data/`)
- [ ] Konten, enquiry, dan file gambar dipindah
- [ ] Semua URL gambar lama di JSON diganti
- [ ] Bisa dijalankan ulang tanpa duplikat
- [ ] Jumlah data cocok dengan tahap 0

### 6. Pembersihan stack lama

**Paket** (hapus, lalu buat ulang `package-lock.json`):
- [ ] backend: `hono`, `@hono/node-server`, `@supabase/supabase-js`, `postgres`
- [ ] frontend: `@supabase/supabase-js`

**File dan kode:**
- [ ] `apps/frontend/src/lib/supabase.ts` dihapus
- [ ] `apps/backend`: `src/auth.ts`, `src/db/*`, `src/routes/*`, `src/index.ts`, `src/dev.ts`, `drizzle.config.ts`, `scripts/*` bebas Supabase, Hono, dan Postgres
- [ ] `src/notify.ts`: Resend diganti SMTP, atau fitur email dihapus
- [ ] Sisa akal-akalan build Vercel dihapus: `export default app`, `/// <reference types="node" />`, `typeRoots`
- [ ] Frontend: `AdminApp.tsx`, `Account.tsx`, `adminApi.ts`, `next.config.ts`
- [ ] Komentar yang menyebut stack lama (misalnya di `lib/orderLike.ts`)

**Konfigurasi dan dokumen:**
- [ ] Env var `SUPABASE_*`, `NEXT_PUBLIC_SUPABASE_*`, `RESEND_API_KEY` hilang dari `.env.example`
- [ ] Tidak ada `vercel.json`, `.vercel/`, `.env.vercel`, `.admin-initial-password`
- [ ] README (root, backend, frontend) ditulis ulang; baris Vercel di `.gitignore` dihapus
- [ ] File `.env` lama tidak ikut diserahkan

**Verifikasi** (jalankan dari root; keduanya harus **tanpa hasil**):
```
git grep -n -I -i -E 'supabase|vercel|postgres|pg-core|pgTable|resend' -- . ':!MIGRATION.md' ':!tools/migrate-data' ':!*package-lock.json'
git grep -n -I -i -w 'hono' -- . ':!MIGRATION.md' ':!*package-lock.json'
```
Lalu di `apps/backend` dan `apps/frontend`, harus `(empty)`:
```
npm ls --omit=dev hono @hono/node-server @supabase/supabase-js postgres
```
- [ ] Ketiga pemeriksaan bersih
- [ ] Setelah data final dipindah: `tools/migrate-data/` **dihapus**, perintah pertama diulang tanpa pengecualian folder itu
- [ ] `MIGRATION.md` dihapus sebelum diserahkan

### 7. Paket serah terima
- [ ] Dockerfile, `docker-compose.yml` (frontend, backend, MySQL, Caddy), `.env.example`
- [ ] Skrip backup dan restore database serta gambar, sudah dicoba
- [ ] README: pasang, update, backup, restore, buat admin
- [ ] `docker compose up` dari clone bersih berhasil
- [ ] Restart container tanpa kehilangan data
- [ ] Typecheck, lint, build bersih
- [ ] Riwayat git diperiksa (atau mulai riwayat baru) agar tidak membawa data pribadi atau rahasia
- [ ] Semua kunci dan password baru di server client

## Sebelum rilis (urusan konten)
- [ ] Datenschutz masih menyebut Microsoft Forms/Microsoft 365: sesuaikan dengan server client, tinjau penasihat hukum
- [ ] Placeholder `[…]` di halaman legal dan kontak diisi
- [ ] Putuskan apakah embed Microsoft Forms (`FormEmbed.tsx`, `lib/forms.ts`, `formUrl`) masih diperlukan; kalau tidak, hapus
