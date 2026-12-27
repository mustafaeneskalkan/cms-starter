const DEFAULT_PATH = "/cms";
// Placeholder origin: only used to detect values that resolve to another site.
const BASE_ORIGIN = "http://internal.invalid";

/**
 * Returns `next` only when it is a same-origin path inside the CMS. The value
 * comes from the URL, so an unchecked one would let a crafted login link send
 * a freshly signed-in admin to another site.
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next) return DEFAULT_PATH;

  let url: URL;
  try {
    url = new URL(next, BASE_ORIGIN);
  } catch {
    return DEFAULT_PATH;
  }

  const insideCms =
    url.pathname === DEFAULT_PATH || url.pathname.startsWith(`${DEFAULT_PATH}/`);
  if (url.origin !== BASE_ORIGIN || !insideCms) return DEFAULT_PATH;

  return `${url.pathname}${url.search}${url.hash}`;
}
