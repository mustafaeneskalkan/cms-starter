import { apiFetch, type ApiResult } from "@/lib/backend/api";
import type { ContentType, Entry, EntryInput, EntrySummary } from "./types";

export const CMS_REQUEST_HEADER = "x-cms-request";

function send<T>(
  method: "POST" | "PUT" | "DELETE",
  path: string,
  body?: BodyInit,
  contentType?: string,
): Promise<ApiResult<T>> {
  return apiFetch<T>(path, {
    method,
    body,
    headers: {
      [CMS_REQUEST_HEADER]: "1",
      ...(contentType ? { "content-type": contentType } : {}),
    },
  });
}

export function fetchEntries(
  type: ContentType,
): Promise<ApiResult<{ entries: EntrySummary[] }>> {
  return apiFetch(`/content-api/entries?type=${type}`);
}

export function fetchEntry(id: string): Promise<ApiResult<{ entry: Entry }>> {
  return apiFetch(`/content-api/entries/${encodeURIComponent(id)}`);
}

export function createEntry(
  type: ContentType,
  input: EntryInput,
): Promise<ApiResult<{ entry: Entry }>> {
  return send("POST", `/content-api/entries?type=${type}`, JSON.stringify(input));
}

export function updateEntry(
  entry: Pick<Entry, "id" | "version">,
  input: EntryInput,
): Promise<ApiResult<{ entry: Entry }>> {
  return send(
    "PUT",
    `/content-api/entries/${entry.id}`,
    JSON.stringify({ ...input, version: entry.version }),
  );
}

export function deleteEntry(id: string): Promise<ApiResult<{ deleted: true }>> {
  return send("DELETE", `/content-api/entries/${id}`);
}

export function uploadImage(file: File): Promise<ApiResult<{ src: string }>> {
  return send(
    "POST",
    "/content-api/images",
    file,
    file.type || "application/octet-stream",
  );
}
