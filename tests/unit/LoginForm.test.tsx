import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import LoginForm from "@/components/auth/LoginForm";
import {
  CMS_ACCESS_DENIED_MESSAGE,
  SessionProvider,
} from "@/contexts/session/SessionContext";
import { json, mockFetch } from "./mockFetch";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

beforeEach(() => {
  push.mockClear();
});

function mockBackend(login: () => Response) {
  return mockFetch({
    "GET /csrf-token": [json({ csrfToken: "csrf" })],
    "GET /api/users/session": [json({ error: "No session" }, 401)],
    "POST /api/users/refresh-token": [json({}, 401)],
    "POST /api/users/login": [login],
    "POST /api/users/logout": [json({ message: "Logged out" })],
  });
}

const loginAs = (role: string) =>
  json({
    message: "ok",
    user: { id: "1", username: "u", email: "u@example.com", role },
    session: { sessionId: "s", expiresIn: 900 },
  });

async function submit() {
  const user = userEvent.setup();
  render(
    <SessionProvider>
      <LoginForm nextPath="/cms/admin/sessions" />
    </SessionProvider>,
  );
  await user.type(screen.getByLabelText("Username or email"), "u");
  await user.type(screen.getByLabelText("Password"), "secret");
  await user.click(screen.getByRole("button", { name: "Login" }));
}

it("signs an admin in and opens the requested page", async () => {
  const backend = mockBackend(loginAs("Admin"));

  await submit();

  await vi.waitFor(() =>
    expect(push).toHaveBeenCalledWith("/cms/admin/sessions"),
  );
  const [request] = backend.callsTo("/api/users/login");
  expect(request.body).toEqual({ usernameOrEmail: "u", password: "secret" });
  expect(request.headers.get("x-xsrf-token")).toBe("csrf");
});

it("refuses a non-admin and ends the session the backend opened", async () => {
  const backend = mockBackend(loginAs("User"));

  await submit();

  expect(await screen.findByText(CMS_ACCESS_DENIED_MESSAGE)).toBeVisible();
  expect(backend.callsTo("/api/users/logout")).toHaveLength(1);
  expect(push).not.toHaveBeenCalled();
});

it("shows the backend's message when sign-in fails", async () => {
  mockBackend(json({ error: "Invalid credentials" }, 400));

  await submit();

  expect(await screen.findByText("Invalid credentials")).toBeVisible();
  expect(push).not.toHaveBeenCalled();
});
