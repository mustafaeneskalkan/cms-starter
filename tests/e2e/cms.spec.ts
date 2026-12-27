import { expect, test as base } from "@playwright/test";

// Fails any test whose pages trip the Content-Security-Policy.
const test = base.extend<{ cspViolations: string[] }>({
  cspViolations: [
    async ({ page }, provide) => {
      const violations: string[] = [];
      page.on("console", (message) => {
        if (message.text().includes("Content Security Policy")) {
          violations.push(message.text());
        }
      });
      await provide(violations);
      expect(violations).toEqual([]);
    },
    { auto: true },
  ],
});

test("signs in, opens the requested page and signs out", async ({ page }) => {
  await page.goto("/cms/admin/sessions");
  await expect(page).toHaveURL("/login?next=%2Fcms%2Fadmin%2Fsessions");

  await page.getByLabel("Username or email").fill("admin");
  await page.getByLabel("Password").fill("correct-password");
  await page.getByRole("button", { name: "Login" }).click();

  await expect(page).toHaveURL("/cms/admin/sessions");
  await expect(page.getByText("42")).toBeVisible();

  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL("/login");

  await page.goto("/cms");
  await expect(page).toHaveURL("/login?next=%2Fcms");
});

test("shows an error for wrong credentials", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Username or email").fill("admin");
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Login" }).click();

  await expect(page.getByText("Invalid credentials")).toBeVisible();
  await expect(page).toHaveURL("/login");
});

for (const path of ["/register", "/reset-password?token=abc"]) {
  test(`${path} renders for signed-out visitors`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("button").first()).toBeEnabled();
  });
}

test("sends security headers on pages, redirects and errors", async ({
  request,
}) => {
  for (const path of ["/login", "/cms", "/no-such-page"]) {
    const response = await request.get(path, { maxRedirects: 0 });
    const headers = response.headers();

    expect(headers["content-security-policy"], path).toContain(
      "frame-ancestors 'none'",
    );
    expect(headers["content-security-policy"], path).not.toContain(
      "unsafe-eval",
    );
    expect(headers["x-content-type-options"], path).toBe("nosniff");
    expect(headers["x-frame-options"], path).toBe("DENY");
    expect(headers["referrer-policy"], path).toBe("strict-origin");
    expect(headers["permissions-policy"], path).toContain("camera=()");
    expect(headers["strict-transport-security"], path).toContain("max-age=");
    expect(headers["x-powered-by"], path).toBeUndefined();
  }
});
