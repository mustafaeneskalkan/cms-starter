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

for (const path of [
  "/register",
  "/reset-password?token=abc",
  "/verify-email?token=abc",
  "/verify-email-change?token=abc",
]) {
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

test("writes a post with an image, publishes it and takes it down", async ({
  page,
}) => {
  const title = `Çay & kahve ${Date.now()}`;
  const slug = title.replace("Çay & kahve ", "cay-kahve-");

  // Public pages must work without the auth backend.
  const backendCalls: string[] = [];

  await page.goto("/login?next=/cms/posts");
  await page.getByLabel("Username or email").fill("admin");
  await page.getByLabel("Password").fill("correct-password");
  await page.getByRole("button", { name: "Login" }).click();
  await page.getByRole("link", { name: "New post" }).click();

  await page.getByLabel("Title").fill(title);
  await expect(page.getByLabel("URL slug")).toHaveValue(slug);

  const content = page.getByRole("textbox", { name: "Content" });
  await content.click();
  await page.keyboard.type("Plain and ");
  await page.getByRole("button", { name: "Bold" }).click();
  await page.keyboard.type("bold text");

  await page.getByRole("button", { name: "Link", exact: true }).click();
  await page.getByLabel("Link address").fill("javascript:alert(1)");
  await page.keyboard.press("Enter");
  await expect(page.getByText("This address can’t be used")).toBeVisible();
  await page.getByLabel("Link address").fill("example.com/tea");
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Link address")).toBeHidden();

  await page.getByLabel("Image files").setInputFiles({
    name: "dot.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
      "base64",
    ),
  });
  await expect(content.locator("img")).toHaveCount(1);
  await page.keyboard.type("After the image");
  await expect(content.locator("img")).toHaveCount(1);
  await content.locator("img").click();
  await page.getByLabel("Image description").fill("A red dot");

  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page).toHaveURL(/\/cms\/posts\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("status")).toContainText("Draft, last saved");
  expect((await page.request.get(`/posts/${slug}`)).status()).toBe(404);

  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Published");

  const visitor = await page.context().browser()!.newContext();
  const site = await visitor.newPage();
  site.on("request", (request) => {
    if (/\/(api|csrf-token)/.test(new URL(request.url()).pathname)) {
      backendCalls.push(request.url());
    }
  });
  await site.goto(new URL("/posts", page.url()).href);
  await site.getByRole("link", { name: title }).click();
  await expect(site.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(site.locator("strong").first()).toHaveText("bold text");
  await expect(
    site.getByRole("link", { name: "example.com/tea" }),
  ).toHaveAttribute("href", "https://example.com/tea");
  const image = site.getByRole("img", { name: "A red dot" });
  await expect(image).toHaveJSProperty("naturalWidth", 1);
  expect(backendCalls).toEqual([]);

  // Unsaved changes are not lost to a stray click.
  await page.getByLabel("Summary").fill("Changed");
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page.getByLabel("Summary")).toHaveValue("Changed");
  await page.getByRole("button", { name: "Update" }).click();
  await expect(page.getByRole("status")).not.toContainText("unsaved");

  await page.getByRole("button", { name: "Unpublish" }).click();
  await expect(page.getByRole("status")).toContainText("Draft");
  expect((await site.reload())?.status()).toBe(404);
  await visitor.close();

  await page.getByRole("button", { name: "Delete post" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page).toHaveURL("/cms/posts");
  await expect(page.getByRole("link", { name: title })).toHaveCount(0);
});

test("publishes a page at the site root", async ({ page }) => {
  const title = `About ${Date.now()}`;

  await page.goto("/login?next=/cms/pages/new");
  await page.getByLabel("Username or email").fill("admin");
  await page.getByLabel("Password").fill("correct-password");
  await page.getByRole("button", { name: "Login" }).click();

  await page.getByLabel("Title").fill("Login");
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByText("is used by the app itself")).toBeVisible();

  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Published");

  await page.goto("/posts");
  await page.getByRole("link", { name: title }).click();
  await expect(page).toHaveURL(`/${title.toLowerCase().replace(" ", "-")}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
});
