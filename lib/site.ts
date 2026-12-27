/** Shown on the public pages and in their browser tabs. */
export const SITE_NAME = "CMS Template";

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en", {
    dateStyle: "long",
    timeZone: "UTC",
  });
}
