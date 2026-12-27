// @vitest-environment node
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import * as entryRoute from "@/app/content-api/entries/[id]/route";
import * as entriesRoute from "@/app/content-api/entries/route";
import * as imagesRoute from "@/app/content-api/images/route";
import * as uploadsRoute from "@/app/uploads/[name]/route";
import RichText from "@/components/content/RichText";
import { MAX_IMAGE_BYTES } from "@/lib/content/images";
import { slugify, slugProblem } from "@/lib/content/slug";
import {
  closeStore,
  getPublishedEntry,
  listPublishedPosts,
} from "@/lib/content/store";
import type { Entry } from "@/lib/content/types";

let directory: string;
const backend = vi.fn<typeof fetch>();

function backendReplies(status: number, role?: string) {
  backend.mockImplementation(async () =>
    Response.json({ user: { role } }, { status }),
  );
}

beforeEach(() => {
  directory = mkdtempSync(path.join(os.tmpdir(), "cms-content-"));
  vi.stubEnv("DATA_DIR", directory);
  vi.stubGlobal("fetch", backend);
  backendReplies(200, "Admin");
});

afterEach(() => {
  closeStore();
  vi.unstubAllEnvs();
  backend.mockReset();
  rmSync(directory, { recursive: true });
});

function request(
  method: string,
  url: string,
  body?: BodyInit,
  headers: Record<string, string> = {},
) {
  return new NextRequest(`http://localhost${url}`, {
    method,
    body,
    headers: { cookie: "accessToken=token", "x-cms-request": "1", ...headers },
  });
}

function doc(...content: object[]) {
  return { type: "doc", content };
}

function paragraph(text: string, marks: object[] = []) {
  return { type: "paragraph", content: [{ type: "text", text, marks }] };
}

const input = {
  title: "Hello",
  slug: "hello",
  excerpt: "",
  body: doc(paragraph("Text")),
  status: "draft",
};

function create(overrides: object = {}, type = "post") {
  return entriesRoute.POST(
    request(
      "POST",
      `/content-api/entries?type=${type}`,
      JSON.stringify({ ...input, ...overrides }),
    ),
  );
}

function update(entry: Entry, overrides: object) {
  return entryRoute.PUT(
    request(
      "PUT",
      `/content-api/entries/${entry.id}`,
      JSON.stringify({ ...input, version: entry.version, ...overrides }),
    ),
    { params: Promise.resolve({ id: entry.id }) },
  );
}

async function entryFrom(response: Response): Promise<Entry> {
  expect(response.ok).toBe(true);
  return (await response.json()).entry;
}

test.each([
  ["Hello, World!", "hello-world"],
  ["Işık ve Çiğdem'in Öyküsü", "isik-ve-cigdemin-oykusu"],
  ["  İstanbul  ", "istanbul"],
  ["日本語 ガイド", "日本語-ガイド"],
  ["!!!", ""],
])("slugify(%j) is %j", (title, slug) => {
  expect(slugify(title)).toBe(slug);
});

test("only pages are kept off the app's own routes", () => {
  expect(slugProblem("page", "login")).toMatch(/used by the app/);
  expect(slugProblem("post", "login")).toBeNull();
  expect(slugProblem("page", "a/b")).not.toBeNull();
});

test("every content route refuses requests that are not from an Admin", async () => {
  const params = { params: Promise.resolve({ id: "x" }) };
  const calls: [string, (r: NextRequest) => Promise<Response>][] = [
    ["GET", entriesRoute.GET],
    ["POST", entriesRoute.POST],
    ["GET", (r) => entryRoute.GET(r, params)],
    ["PUT", (r) => entryRoute.PUT(r, params)],
    ["DELETE", (r) => entryRoute.DELETE(r, params)],
    ["POST", imagesRoute.POST],
  ];
  vi.spyOn(console, "error").mockImplementation(() => {});

  for (const [method, call] of calls) {
    const send = (headers = {}) =>
      call(request(method, "/content-api/x", undefined, headers));

    expect((await send({ cookie: "" })).status).toBe(401);
    backendReplies(401);
    expect((await send()).status).toBe(401);
    backendReplies(200, "User");
    expect((await send()).status).toBe(403);
    backendReplies(500);
    expect((await send()).status).toBe(503);

    if (method === "GET") continue;
    backendReplies(200, "Admin");
    const forged = new NextRequest("http://localhost/content-api/x", {
      method,
      headers: { cookie: "accessToken=token" },
    });
    expect((await call(forged)).status).toBe(403);
  }
});

test("drafts stay private until published, and keep their first date", async () => {
  const draft = await entryFrom(await create());
  expect(getPublishedEntry("post", "hello")).toBeNull();
  expect(draft.publishedAt).toBeNull();

  const live = await entryFrom(await update(draft, { status: "published" }));
  expect(getPublishedEntry("post", "hello")?.title).toBe("Hello");
  expect(getPublishedEntry("page", "hello")).toBeNull();
  expect(listPublishedPosts({ limit: 10, offset: 0 })).toHaveLength(1);

  const hidden = await entryFrom(await update(live, { status: "draft" }));
  expect(getPublishedEntry("post", "hello")).toBeNull();
  expect(hidden.publishedAt).toBe(live.publishedAt);
});

test("refuses to overwrite a newer version or reuse a slug", async () => {
  const entry = await entryFrom(await create());
  await entryFrom(await update(entry, { title: "Newer" }));
  const stale = await update(entry, { title: "Stale" });
  expect(stale.status).toBe(409);
  expect((await stale.json()).error).toMatch(/another tab/);

  const duplicate = await create();
  expect(duplicate.status).toBe(409);
  expect((await duplicate.json()).error).toMatch(/URL slug/);
  expect((await create({}, "page")).status).toBe(201);
});

test.each([
  ["an empty title", { title: " " }],
  ["an unknown status", { status: "live" }],
  ["an unknown node", { body: doc({ type: "iframe" }) }],
  ["a body that is not a document", { body: paragraph("Text") }],
  [
    "an image from another site",
    { body: doc({ type: "image", attrs: { src: "https://example.com/a.png" } }) },
  ],
])("refuses %s", async (_name, overrides) => {
  expect((await create(overrides)).status).toBe(400);
});

test("renders text escaped and drops unsafe link addresses", () => {
  const link = (href: string) => [{ type: "link", attrs: { href } }];
  const html = renderToStaticMarkup(
    createElement(RichText, {
      body: doc(
        paragraph("<script>x</script>"),
        paragraph("bad", link("javascript:alert(1)")),
        paragraph("good", link("https://example.com")),
      ),
    }),
  );
  expect(html).toContain("&lt;script&gt;");
  expect(html).not.toContain("javascript:");
  expect(html).toContain('href="https://example.com"');
});

function upload(body: BodyInit) {
  return imagesRoute.POST(
    request("POST", "/content-api/images", body, {
      "content-type": "image/png",
    }),
  );
}

function serve(name: string) {
  return uploadsRoute.GET(new Request("http://localhost"), {
    params: Promise.resolve({ name }),
  });
}

async function uploadAndFetch(image: Buffer): Promise<Response> {
  const uploaded = await upload(new Uint8Array(image));
  expect(uploaded.status).toBe(201);
  return serve((await uploaded.json()).src.replace("/uploads/", ""));
}

test("accepts real images only", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

  expect((await upload("<svg onload='alert(1)'/>")).status).toBe(415);
  expect((await upload(Uint8Array.from(pngSignature))).status).toBe(415);
  expect((await upload(new Uint8Array(MAX_IMAGE_BYTES + 1))).status).toBe(413);
  expect((await serve("../content.db")).status).toBe(404);
});

test.each(["jpeg", "png", "webp", "avif"] as const)(
  "removes metadata from a %s and keeps it upright",
  async (format) => {
    // Stored sideways: 40x20 pixels, to be shown as 20x40.
    const photo = await sharp({
      create: { width: 40, height: 20, channels: 3, background: "teal" },
    })
      .withExif({ IFD0: { Make: "PhoneMaker" }, IFD3: { GPSLatitudeRef: "N" } })
      .withXmp("<x:xmpmeta xmlns:x='adobe:ns:meta/'>secret</x:xmpmeta>")
      .withMetadata({ orientation: 6 })
      .toFormat(format)
      .toBuffer();
    expect((await sharp(photo).metadata()).exif).toBeDefined();

    const served = await uploadAndFetch(photo);
    expect(served.headers.get("content-type")).toBe(`image/${format}`);
    const metadata = await sharp(await served.arrayBuffer()).metadata();
    expect(metadata).toMatchObject({ width: 20, height: 40 });
    expect(metadata.exif).toBeUndefined();
    expect(metadata.xmp).toBeUndefined();
    expect(metadata.orientation).toBeUndefined();
  },
);

test("keeps animations moving", async () => {
  const frame = (background: string) =>
    sharp({ create: { width: 8, height: 8, channels: 3, background } })
      .png()
      .toBuffer();
  const frames = [await frame("red"), await frame("blue")];
  const gif = await sharp(frames, { join: { animated: true } }).gif().toBuffer();

  const served = await uploadAndFetch(gif);
  const metadata = await sharp(await served.arrayBuffer(), {
    animated: true,
  }).metadata();
  expect(metadata.pages).toBe(2);
});
