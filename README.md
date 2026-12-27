# CMS Starter

Next.js CMS starter wired to the [Backend Template](https://github.com/mustafaeneskalkan/backend) via same-origin proxying, cookie-based JWT auth, and Next.js 16 `proxy.ts` route protection.

## Prerequisites

- Node.js 22+ (Node.js 20 reached end of life in April 2026)
- Backend running on port `4000` (see `Server Apps/backend`)
- MongoDB configured for the backend
- SMTP configured if using registration / password reset emails

## Quick start

1. **Backend** — from the backend repo:

   ```bash
   npm install
   cp .env.example .env
   # Set MONGODB_URI, JWT secrets, SMTP, etc.
   npm run dev
   ```

   Ensure backend env includes:

   ```env
   CORS_ORIGIN=http://localhost:3000
   COOKIE_SAME_SITE=lax
   COOKIE_SECURE=false
   COOKIE_DOMAIN=
   FRONTEND_URL=http://localhost:3000
   ```

   - `COOKIE_DOMAIN` must be empty on localhost. With the backend example's `.example.com`, the browser drops every cookie and sign-in fails.
   - `FRONTEND_URL` is where the links in the backend's emails point, so it must be the CMS address.
   - In production, set `TRUST_PROXY=1` in the backend if your version has it, or every CMS user shares one login limit. Run the CMS behind a reverse proxy that sets `X-Forwarded-For` itself. Without one, a client can send its own value and get past the limit.

2. **CMS** — from this repo:

   ```bash
   npm install
   cp .env.example .env.local
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

3. **Admin user** — create a user in the backend with `role: "Admin"` and a verified email, then sign in at `/login`.

## Architecture

| Layer | Role |
|---|---|
| `next.config.ts` rewrites | Proxies `/csrf-token`, `/health`, and `/api/*` to `BACKEND_URL` so httpOnly cookies are set on the CMS origin |
| `proxy.ts` | Redirects requests without an access cookie from `/cms/*` to `/login`. It does not check that the cookie is still valid |
| `SessionContext` | CSRF handling, session refresh, public auth flows, and Admin role enforcement. `sessionStatus` tells signed out, not an Admin, and backend unavailable apart |
| CMS layout | Sends signed-out users to `/login`, and shows a message to non-admins or when the backend is unavailable |
| Login page | Sends users whose session the backend confirms on to the CMS |

```text
Browser → localhost:3000/api/* → rewrite → localhost:4000/api/*
Browser → /cms/* → proxy.ts (accessToken cookie) → CMS pages
```

## Auth flows

- **Login / register** — public routes via `/api/users/login` and `/api/users/register`
- **CMS access** — requires `user.role === "Admin"` (enforced after login and on session refresh)
- **Sign-up** — new accounts have no Admin role, so `/register` creates the account and signs it out again. Give it the role in the backend
- **Password reset** — `/reset-password` (request + token reset)
- **Email links** — `/verify-email` and `/verify-email-change` confirm the token from the backend's emails
- **Admin demo** — `/cms/admin/sessions` calls `GET /api/admin/sessions/stats`

## Environment variables

| Variable | Default | Description |
|---|---|---|
| `BACKEND_URL` | `http://localhost:4000` | Backend origin for Next.js rewrites |
| `ACCESS_TOKEN_COOKIE_NAME` | `accessToken` | Cookie name checked by `proxy.ts`. Must match the backend |
| `NEXT_PUBLIC_CSRF_COOKIE_NAME` | `XSRF-TOKEN` | CSRF cookie name. Must match the backend's `CSRF_COOKIE_NAME`. Read at build time |

## Scripts

```bash
npm run dev    # Start dev server
npm run build  # Production build
npm run start  # Start production server
npm run lint   # ESLint
npm run typecheck  # TypeScript
npm test           # Unit tests (Vitest)
npm run test:e2e   # End-to-end tests (Playwright)
```

## Tests

Unit tests live in `tests/unit`. The end-to-end tests in `tests/e2e` build the CMS and run it in Chromium against a small mock backend, so they need neither the real backend nor MongoDB. Install the browser once with `npx playwright install chromium`.

The end-to-end build points at the mock backend, so run `npm run build` again before `npm run start`.

GitHub Actions runs lint, type check and both test suites on every pull request. Dependabot proposes dependency updates weekly.

## Security headers

`lib/securityHeaders.ts` defines the headers sent with every page, including a Content-Security-Policy that only allows the CMS's own origin. To load scripts, images, fonts or API data from another origin, add that origin to the matching directive there. Proxied `/api` responses carry the backend's own headers instead.

The policy allows inline scripts, because the pages are prerendered and Next.js inlines its bootstrap code. Removing that needs [nonces](https://nextjs.org/docs/app/guides/content-security-policy), which make every page render per request.

## API reference

See the backend OpenAPI spec: [Backend OpenAPI](https://github.com/mustafaeneskalkan/backend/blob/main/docs/openapi.bundle.yaml)
