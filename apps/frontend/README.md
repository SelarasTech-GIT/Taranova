# Website and admin dashboard

Next.js application. German pages at `/`, English at `/en`, dashboard at `/admin`.

| Command | Purpose |
|---|---|
| `npm run dev` | Development server on http://localhost:3000 |
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` | Lint |

## Settings

See `.env.example`. These values are fixed at build time, so rebuild after changing them (except `REVALIDATE_SECRET`).

- `NEXT_PUBLIC_API_URL`: API address as seen by the browser. Empty means the same domain as the website.
- `API_INTERNAL_URL`: API address as seen by the Next.js server, if different.
- `REVALIDATE_SECRET`: must match the API; used to refresh cached content after saving.

Content is read from the API and cached. If the API is unreachable, the default texts in `src/content/` are shown.
