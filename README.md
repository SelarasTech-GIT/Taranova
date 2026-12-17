# Taranova Group website

Company website (German at `/`, English at `/en`) with an admin dashboard at `/admin` for editing content, uploading images and handling enquiries.

| Part | Technology | Folder |
|---|---|---|
| Website and dashboard | Next.js, React, TypeScript, Tailwind CSS | [apps/frontend](apps/frontend) |
| API | Express, TypeScript, Drizzle ORM | [apps/backend](apps/backend) |
| Database | MySQL 8 | [docker-compose.yml](docker-compose.yml) |
| Admin login | Better Auth (session cookie) | |
| Images | Folder on the server (`UPLOAD_DIR`) | |
| Email notifications (optional) | SMTP with OAuth (Microsoft 365 or Google) | |

## Run locally

Requirements: Node.js 24 and Docker.

```bash
cp .env.example .env                                   # set the database passwords
cp apps/backend/.env.example apps/backend/.env         # set DATABASE_URL and the secrets
cp apps/frontend/.env.example apps/frontend/.env.local # same REVALIDATE_SECRET as the backend

docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d mysql

cd apps/backend
npm ci
npm run db:migrate
npm run admin -- create you@example.com            # first account = superadmin
npm run dev                                            # API on http://localhost:4000
```

In a second terminal:

```bash
cd apps/frontend
npm ci
npm run dev                                            # website on http://localhost:3000
```

## Admin dashboard

| Address | Page |
|---|---|
| `/admin/content/<de\|en>/<section>` | Edit content per language and section |
| `/admin/enquiries` | Enquiries table and Excel export |
| `/admin/account` | Change password, sign out everywhere; superadmins also manage accounts |

The dashboard is available in German (default) and English (DE · EN switch in the header, remembered per browser; texts in `src/lib/adminText.ts`). This is separate from the content language being edited. Every section has a live preview of unsaved changes (`/admin/preview`, only embeddable from the same domain).

Links, menu labels and the brand name are fixed in code (`src/lib/contentRules.ts`). Images, the logo, the legal company name, email and phone are shared between German and English; lists that contain images keep the same items in both languages.

## Where data lives

- Content, enquiries and admin accounts: MySQL, stored in the Docker volume `taranova_mysql-data`.
- Uploaded images: `UPLOAD_DIR` (by default `apps/backend/uploads`).

Back up both. `docker compose down -v` deletes the database volume and all content with it.

## Deployment

The production setup (container images, reverse proxy with HTTPS, backup and restore scripts) is not part of this repository yet.
