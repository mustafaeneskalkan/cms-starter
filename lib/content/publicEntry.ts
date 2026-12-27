import { cache } from "react";
import { getPublishedEntry } from "./store";
import type { ContentType, Entry } from "./types";

/**
 * Finds the entry for a slug from the URL. Cached for the length of a request,
 * because a page needs it for both its metadata and its content.
 */
export const findPublicEntry = cache(
  (type: ContentType, urlSlug: string): Entry | null => {
    try {
      // Non-Latin slugs arrive percent-encoded.
      return getPublishedEntry(type, decodeURIComponent(urlSlug));
    } catch (error) {
      if (error instanceof URIError) return null;
      throw error;
    }
  },
);
