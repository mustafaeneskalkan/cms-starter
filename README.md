# CMS Starter

Next.js CMS starter wired to the [Backend Template](https://github.com/mustafaeneskalkan/backend) via same-origin proxying, cookie-based JWT auth, and Next.js 16 `proxy.ts` route protection.

## Screenshots

Posts and pages share one editor. These are its main parts:

![The post editor with seven numbered notes: the draft or published status, the URL slug, the summary, the formatting toolbar, the image description, an image in the text, and the Publish button](docs/screenshots/editor.png)

| All posts, drafts included | A published post on the public site |
|---|---|
| ![The Posts screen, a table with the title, status and last saved time of each post](docs/screenshots/posts.png) | ![A public post with its title, date, text and image, below a header that links to the published pages](docs/screenshots/public-post.png) |
| **Admin sign-in** | **Session stats from the backend** |
| ![The login form, with links to create an account and reset the password](docs/screenshots/login.png) | ![The Session stats screen, with counts of users, active sessions and expired sessions](docs/screenshots/session-stats.png) |

The content and numbers shown are made up.

## Prerequisites

- Node.js 22.13+ (the content database uses Node's built-in SQLite)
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

## Posts and pages

Admins write posts and pages under `/cms/posts` and `/cms/pages`, in a [TipTap](https://tiptap.dev) editor with image uploads by button, paste or drop. Published posts appear at `/posts` and `/posts/<slug>`, published pages at `/<slug>`. Drafts are not public. Saving a published entry changes the live version right away.

The CMS stores this content itself, so the backend only has to handle sign-in:

| What | Where |
|---|---|
| Posts and pages | `data/content.db`, a SQLite database. All queries are in `lib/content/store.ts` |
| Images | `data/uploads`, served from `/uploads/...`. PNG, JPEG, GIF, WebP or AVIF, up to 10 MB |
| API for the editor | `/content-api/*`. Each request checks with the backend that the session belongs to an Admin. It is not under `/api`, because that is proxied to the backend |
| Editor features | `lib/content/extensions.ts`, shared by the editor, the server-side validation and the public pages |

- **Hosting** needs a persistent disk and a single server. Set `DATA_DIR` to a folder on that disk and back it up. On serverless hosts such as Vercel, files do not last, so replace `lib/content/store.ts` and `lib/content/images.ts` with a hosted database and object storage first.
- **Images are public** to anyone with their address, even while the post is a draft. Location, camera details and other metadata are removed on upload by encoding the image again. Images are not deleted along with the post.
- **New top-level routes** should be added to the reserved slugs in `lib/content/slug.ts`, so that no page can use the same address.
- Node.js 22 prints an `ExperimentalWarning` about SQLite when the CMS starts.

## Environment variables

| Variable | Default | Description |
|---|---|---|
| `BACKEND_URL` | `http://localhost:4000` | Backend origin. Set it for `npm run build`, which fixes the rewrites, and for `npm run start`, which checks Admin sessions |
| `ACCESS_TOKEN_COOKIE_NAME` | `accessToken` | Cookie name checked by `proxy.ts` and `/content-api`. Must match the backend |
| `NEXT_PUBLIC_CSRF_COOKIE_NAME` | `XSRF-TOKEN` | CSRF cookie name. Must match the backend's `CSRF_COOKIE_NAME`. Read at build time |
| `DATA_DIR` | `./data` | Folder for the content database and uploaded images |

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
