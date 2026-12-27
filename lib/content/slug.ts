import type { ContentType } from "./types";

export const MAX_SLUG_LENGTH = 100;

// Pages live at the site root, so they must not shadow, or be shadowed by, the
// app's own routes. Add new top-level routes here.
const RESERVED_PAGE_SLUGS = new Set([
  "api",
  "cms",
  "content-api",
  "csrf-token",
  "health",
  "login",
  "posts",
  "register",
  "reset-password",
  "uploads",
  "verify-email",
  "verify-email-change",
]);

// Letters that Unicode does not decompose into a base letter and an accent.
const LETTERS: Record<string, string> = {
  ı: "i",
  ß: "ss",
  ø: "o",
  æ: "ae",
  œ: "oe",
  đ: "d",
  ł: "l",
};

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[ıßøæœđł]/g, (letter) => LETTERS[letter])
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .normalize("NFC")
    .replace(/['’]/g, "")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/^-+|-+$/g, "");
}

/** Returns what is wrong with the slug, or null when it can be used. */
export function slugProblem(type: ContentType, slug: string): string | null {
  if (!slug) return "Enter a URL slug.";
  if (slug !== slugify(slug)) {
    return "The URL slug can only contain lowercase letters, numbers and single hyphens.";
  }
  if (type === "page" && RESERVED_PAGE_SLUGS.has(slug)) {
    return `The URL slug "${slug}" is used by the app itself. Choose another one.`;
  }
  return null;
}
