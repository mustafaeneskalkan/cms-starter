import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import SignupForm from "@/components/auth/SignupForm";
import VerifyEmailForm from "@/components/auth/VerifyEmailForm";
import { SessionProvider } from "@/contexts/session/SessionContext";
import { json, mockFetch } from "./mockFetch";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const signedOut = {
  "GET /csrf-token": [json({ csrfToken: "csrf" })],
  "GET /api/users/session": [json({ error: "No session" }, 401)],
  "POST /api/users/refresh-token": [json({}, 401)],
};

it("reports a sign-up as a created account and ends its session", async () => {
  const backend = mockFetch({
    ...signedOut,
    "POST /api/users/register": [
      // The backend leaves `role` out of this response.
      json(
        {
          message: "ok",
          user: { id: "1", username: "new_user", email: "new@example.com" },
          session: { sessionId: "s", expiresIn: 900 },
        },
        201,
      ),
    ],
    "POST /api/users/logout": [json({ message: "Logged out" })],
  });
  const user = userEvent.setup();
  render(
    <SessionProvider>
      <SignupForm />
    </SessionProvider>,
  );

  await user.type(screen.getByLabelText("Username"), "new_user");
  await user.type(screen.getByLabelText("Email"), "new@example.com");
  const password = screen.getByLabelText("Password");
  await user.type(password, "password");
  expect(password).toBeInvalid();
  await user.clear(password);
  await user.type(password, "Password1");
  expect(password).toBeValid();
  await user.click(screen.getByRole("button", { name: "Sign up" }));

  expect(await screen.findByRole("status")).toHaveTextContent(
    /Account created.*new@example\.com/,
  );
  expect(backend.callsTo("/api/users/logout")).toHaveLength(1);
  expect(push).not.toHaveBeenCalled();
});

it.each([
  ["/api/users/verify-email", false],
  ["/api/users/verify-email-change", true],
])("confirms the token at %s only after a click", async (path, isEmailChange) => {
  const backend = mockFetch({
    ...signedOut,
    [`POST ${path}`]: [json({ message: "Confirmed" })],
  });
  render(
    <SessionProvider>
      <VerifyEmailForm token="abc" isEmailChange={isEmailChange} />
    </SessionProvider>,
  );
  expect(backend.callsTo(path)).toHaveLength(0);

  await userEvent.click(screen.getByRole("button", { name: "Confirm email" }));

  expect(await screen.findByText("Confirmed")).toBeVisible();
  expect(backend.callsTo(path)[0].body).toEqual({ token: "abc" });
});
