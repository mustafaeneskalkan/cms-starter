import { describe, expect, it } from "vitest";
import { safeNextPath } from "@/lib/safeNextPath";

describe("safeNextPath", () => {
  it.each([
    "/cms",
    "/cms/admin/sessions",
    "/cms/admin/sessions?page=2#top",
  ])("keeps the CMS path %s", (next) => {
    expect(safeNextPath(next)).toBe(next);
  });

  it.each([
    null,
    undefined,
    "",
    "https://evil.example/cms",
    "//evil.example/cms",
    "/\\evil.example/cms",
    "\t//evil.example/cms",
    "javascript:alert(1)",
    "http://[",
    "/login",
    "/cmsevil",
    "/cms/../login",
  ])("falls back to /cms for %j", (next) => {
    expect(safeNextPath(next)).toBe("/cms");
  });
});
