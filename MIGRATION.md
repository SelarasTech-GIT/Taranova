# Instruksi rombak tech stack: Taranova Group

## Tujuan
Source code akan diserahkan ke client dan **dipasang di server milik client**. Tidak boleh ada ketergantungan pada Supabase, Vercel, atau akun pribadi mana pun. Tampilan dan fitur harus sama dengan versi sekarang.

| Lapisan | Sekarang | Target |
|---|---|---|
| Frontend | Next.js + React + TypeScript + Tailwind | Tetap |
| Backend | Hono di Vercel | Express + TypeScript |
| Database | Supabase Postgres | MySQL 8 |
| ORM | Drizzle (pg) | Drizzle (mysql2) |
| Login | Supabase Auth | Better Auth |
| Gambar | Supabase Storage | Folder di server (volume) |
| Deploy | Vercel | Docker Compose + reverse proxy HTTPS (Caddy) |

Asumsi: server Linux, Docker boleh dipasang. Kalau tidak, berhenti dan tanyakan.

## Aturan kerja
- Kerjakan hanya di repo baru ini. Jangan mengubah proyek lama, repo GitHub lama, atau Vercel.
- Supabase lama **hanya boleh dibaca** (untuk memindahkan data).
- Baca `apps/frontend/AGENTS.md` dan dokumentasi di `node_modules/next/dist/docs/` sebelum mengubah kode Next.js. Versi ini memakai `cacheComponents` dan `'use cache'`.
- Cek dokumentasi versi terbaru Express, Better Auth, dan Drizzle MySQL. Jangan mengandalkan ingatan.
- Rahasia hanya di file `.env` (tidak di-commit), tidak ditampilkan di output.
- Kerjakan per tahap, uji, lalu commit. Jangan push tanpa diminta.

## Perilaku yang harus dipertahankan

### API (alamat dan bentuk respons sama)
| Endpoint | Akses | Catatan |
|---|---|---|
| `GET /api/health` | publik | `{ok:true}` |
| `GET /api/content/:locale` | publik | `de`/`en`, objek per section, `Cache-Control: no-store` |
| `GET`, `PUT /api/admin/content/:locale/:key` | admin | key: site, hero, services, team, process, roles, requirements, references, contact, enquiryPage, legal. Setelah PUT panggil `/api/revalidate` di frontend |
| `POST /api/enquiry` | publik | validasi Zod, honeypot `website`, `consent` wajib, 201 |
| `GET`, `PATCH`, `DELETE /api/admin/enquiries[/:id]` | admin | id bukan UUID: 400 |
| `POST /api/admin/upload` | admin | field `file`, respons `{url}` |
| `GET /api/admin/me` | admin | `{expiresAt, maxHours}` |

### Login dan keamanan
- Tanpa pendaftaran publik. Admin dibuat lewat skrip. Hanya role `admin` yang boleh mengakses endpoint admin (401 tanpa sesi, 403 bukan admin).
- Sesi maksimal 8 jam sejak login (`ADMIN_SESSION_MAX_HOURS`), tidak diperpanjang oleh aktivitas. Lewat batas: 401 `{error:"session_expired"}` dan sesi dicabut.
- Logout otomatis 30 menit idle, ganti password (min 12, huruf dan angka), keluar di semua perangkat. **Tanpa MFA.**
- Batasi percobaan login (rate limit).
- CORS hanya `CORS_ORIGINS` dan `FRONTEND_URL`.
- Upload: jenis ditentukan dari isi file (JPG, PNG, WebP, AVIF), SVG ditolak, maksimal 4 MB, nama file acak.
- Pertahankan header keamanan di `apps/frontend/next.config.ts`, sesuaikan CSP dan `images.remotePatterns` ke domain sendiri.

### Konten dan tampilan
- Dua bahasa: `/` Jerman, `/en` Inggris. Halaman legal: `/impressum`, `/datenschutz`, `/cookies`, `/en/legal-notice`, `/en/privacy-policy`, `/en/cookie-policy`.
- Konten disimpan sebagai JSON per (key, locale). MySQL juga tidak menjaga urutan kunci JSON, jadi `lib/orderLike.ts` tetap dipakai.
- Dashboard admin: editor semua section, upload gambar, daftar enquiry dengan **Export to Excel** (`lib/xlsx.ts`), tab Account.
- Kartu Roles hanya gambar dan label (label tampil saat gambar lambat atau gagal).

## File yang bergantung pada Supabase
- Backend: `src/auth.ts`, `src/db/index.ts`, `src/db/schema.ts`, `src/routes/upload.ts`, `scripts/seed.ts`, `scripts/set-admin-password.ts`
- Frontend: `src/lib/supabase.ts`, `src/lib/adminApi.ts`, `src/components/admin/AdminApp.tsx`, `src/components/admin/Account.tsx`, `next.config.ts`

## Tahapan
1. **Express:** pindahkan route dan middleware. Tambahkan script `build` dan `start` untuk produksi.
2. **MySQL:** skema Drizzle MySQL, migrasi tersimpan di repo, MySQL lokal lewat Docker.
3. **Better Auth:** server dan klien, tabel auth, skrip buat admin dan reset password.
4. **Gambar:** simpan di folder volume, sajikan dengan `X-Content-Type-Options: nosniff`.
5. **Pindah data:** skrip yang membaca Supabase lama (konten, enquiry, file gambar), menyimpannya ke server baru, dan **mengganti semua URL gambar** di dalam JSON. Bisa dijalankan ulang tanpa menduplikasi data.
6. **Paket serah terima:** Dockerfile, `docker-compose.yml` (frontend, backend, MySQL, Caddy), `.env.example`, skrip backup database dan gambar, `README.md` panduan pasang, update, backup, dan restore.

## Selesai bila
- `docker compose up` dari clone bersih menghasilkan situs yang jalan.
- Teruji: baca dan simpan semua section di DE dan EN, perubahan tampil di web, login, sesi kedaluwarsa, 401/403, ganti password, upload (termasuk file palsu dan terlalu besar), enquiry, export Excel, 40 permintaan serentak, restart container tanpa kehilangan data.
- Typecheck, lint, dan build bersih.
- Tidak ada sisa referensi Supabase atau Vercel selain di skrip pindah data.

## Belum diketahui (tanyakan ke client)
- Domain website dan API.
- Versi Linux, dan apakah sudah ada MySQL atau web server.
- SMTP untuk email (tanpa itu, reset password hanya lewat skrip).
- Siapa yang merawat server dan backup.

## Catatan untuk serah terima
- Teks Datenschutz masih menyebut Microsoft Forms, Microsoft 365, Vercel, dan Supabase. Perbarui sesuai server client dan minta ditinjau penasihat hukum.
- Placeholder `[…]` di halaman legal dan kontak belum diisi.
