// Minimal stand-in for the backend's auth API, so the end-to-end tests need no
// database. The session lives entirely in the accessToken cookie.
import { createServer } from "node:http";

const CSRF_TOKEN = "e2e-csrf-token";
const ACCESS_TOKEN = "e2e-access-token";
const PASSWORD = "correct-password";

const admin = {
  id: "1",
  username: "admin",
  email: "admin@example.com",
  emailVerified: true,
  role: "Admin",
};

const routes = {
  "GET /health": () => ({ body: { status: "ok" } }),
  "GET /csrf-token": () => ({
    body: { csrfToken: CSRF_TOKEN },
    cookie: `XSRF-TOKEN=${CSRF_TOKEN}; Path=/; SameSite=Lax`,
  }),
  "POST /api/users/login": ({ body }) =>
    body.usernameOrEmail === admin.username && body.password === PASSWORD
      ? {
          body: {
            message: "Logged in",
            user: admin,
            session: { sessionId: "s1", expiresIn: 900 },
          },
          cookie: `accessToken=${ACCESS_TOKEN}; Path=/; HttpOnly; SameSite=Lax`,
        }
      : { status: 401, body: { error: "Invalid credentials" } },
  "POST /api/users/logout": () => ({
    body: { message: "Logged out" },
    cookie: "accessToken=; Path=/; HttpOnly; Max-Age=0",
  }),
  "GET /api/users/session": ({ signedIn }) =>
    signedIn
      ? { body: { user: admin, session: { sessionId: "s1" } } }
      : { status: 401, body: { error: "Unauthorized" } },
  "GET /api/admin/sessions/stats": ({ signedIn }) =>
    signedIn
      ? {
          body: {
            totalUsers: 42,
            usersWithActiveSessions: 7,
            totalActiveSessions: 9,
            expiredSessions: 3,
          },
        }
      : { status: 401, body: { error: "Unauthorized" } },
};

createServer(async (req, res) => {
  let raw = "";
  for await (const chunk of req) raw += chunk;

  const { pathname } = new URL(req.url, "http://localhost");
  const route = routes[`${req.method} ${pathname}`];

  let reply;
  if (!route) {
    reply = { status: 401, body: { error: "Unauthorized" } };
  } else if (
    req.method === "POST" &&
    req.headers["x-xsrf-token"] !== CSRF_TOKEN
  ) {
    reply = { status: 403, body: { code: "CSRF_INVALID" } };
  } else {
    reply = route({
      body: raw ? JSON.parse(raw) : {},
      signedIn: (req.headers.cookie ?? "").includes(ACCESS_TOKEN),
    });
  }

  res.writeHead(reply.status ?? 200, {
    "content-type": "application/json",
    ...(reply.cookie ? { "set-cookie": reply.cookie } : {}),
  });
  res.end(JSON.stringify(reply.body));
}).listen(Number(process.env.PORT ?? 4100));
