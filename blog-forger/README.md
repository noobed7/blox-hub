# BlogForger (frontend)

The admin / blog-builder SPA. Talks to the Next.js backend in `../backend`
for real data (auth, pages, media, domains).

## Quick start

```sh
# 1. Install
npm i

# 2. Configure the API base URL
cp .env.example .env.local
# edit .env.local and set VITE_API_URL to your backend URL
# (default: http://localhost:3000)

# 3. Run the dev server
npm run dev
```

The dev server runs on `http://localhost:8080` (configured in `vite.config.ts`).
The backend, by default, runs on `http://localhost:3000` and is configured to
allow this origin via `FRONTEND_URL` (see `backend/.env.example`).

## How auth works

1. The SPA always sends the session cookie (`credentials: "include"`) when
   calling `${VITE_API_URL}/api/*`.
2. If any request returns `401`, the API client redirects the browser to
   `${VITE_API_URL}/api/auth/signin?callbackUrl=<current-url>`, which kicks
   off Google SSO via NextAuth on the backend.
3. After login, the backend redirects back to the SPA. The session cookie
   is then visible to subsequent fetches.

## What is wired to the backend

| Surface | Backend endpoints |
| --- | --- |
| `AdminHeader` user chip | `GET /api/me` |
| Pages list (`/pages`) | `GET /api/pages`, `DELETE /api/pages/:id` |
| Blog Builder (`/blog-builder`, `/blog-builder?id=:id`) | `GET/POST/PUT /api/pages` |
| Media library (`/media`) and `MediaPicker` | `POST /api/media/upload-url`, `POST /api/media`, `GET /api/media`, `DELETE /api/media/:id` |
| Settings → Domains tab | `GET/POST/DELETE /api/domains` |

## What is still local-only

These pages keep using the in-memory / `localStorage` stores under
`src/lib/*Store.ts` until matching backend endpoints exist:

- `Comments`, `Categories`, `Stats`, `Feedback`, `Plugins`
- `Settings` (general/appearance/notifications/advanced — only the **Domains**
  tab calls the backend)
- `BlogBuilder` "Save as template (local)" — explicitly browser-local; use
  Save / Publish to persist a real page through the API.

## Tech

Vite, TypeScript, React, shadcn-ui, Tailwind CSS, `@tanstack/react-query`,
`@dnd-kit`, `react-router-dom`.
