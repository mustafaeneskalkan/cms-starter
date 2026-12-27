import type { JSONContent } from "@tiptap/core";

export const CONTENT_TYPES = ["post", "page"] as const;
export type ContentType = (typeof CONTENT_TYPES)[number];

export const CONTENT_STATUSES = ["draft", "published"] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export type EntryInput = {
  title: string;
  slug: string;
  excerpt: string;
  /** TipTap document. */
  body: JSONContent;
  status: ContentStatus;
};

export type Entry = EntryInput & {
  id: string;
  type: ContentType;
  /** Goes up by one on every save, to detect edits made in another tab. */
  version: number;
  createdAt: string;
  updatedAt: string;
  /** When it was first published. Unpublishing keeps it. */
  publishedAt: string | null;
};

export type EntrySummary = Omit<Entry, "body">;

export function publicPath(type: ContentType, slug: string): string {
  return type === "post" ? `/posts/${slug}` : `/${slug}`;
}
