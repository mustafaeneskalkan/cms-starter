import type { NextRequest } from "next/server";
import { type CurrentSessionResponse, isAdminUser } from "@/lib/backend/types";
import { CMS_REQUEST_HEADER } from "./client";
import type { SaveResult } from "./store";
import type { ContentType } from "./types";

export function errorResponse(status: number, error: string): Response {
  return Response.json({ error }, { status });
}

/**
 * Asks the backend whether the request comes from a signed-in Admin. Returns
 * the response to send when it does not, or null when it may go ahead.
 *
 * Every content-api route must call this first: proxy.ts only checks that a
 * cookie exists, and only for /cms.
 */
export async function rejectNonAdmin(
  request: NextRequest,
): Promise<Response | null> {
  // Another site can make a browser send the session cookie, but it cannot add
  // a custom header without a CORS preflight, which this app never grants.
  if (request.method !== "GET" && !request.headers.has(CMS_REQUEST_HEADER)) {
    return errorResponse(403, "Cross-site request refused.");
  }

  const cookieName = process.env.ACCESS_TOKEN_COOKIE_NAME ?? "accessToken";
  if (!request.cookies.has(cookieName)) {
    return errorResponse(401, "You are signed out. Sign in and try again.");
  }

  const headers = new Headers();
  for (const name of ["cookie", "user-agent", "x-forwarded-for"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  try {
    const backend = process.env.BACKEND_URL ?? "http://localhost:4000";
    const response = await fetch(`${backend}/api/users/session`, {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 401) {
      return errorResponse(401, "You are signed out. Sign in and try again.");
    }
    if (response.status === 403) {
      return errorResponse(403, "CMS access requires an Admin account.");
    }
    if (!response.ok) throw new Error(`Backend replied ${response.status}`);

    const { user } = (await response.json()) as CurrentSessionResponse;
    return isAdminUser(user)
      ? null
      : errorResponse(403, "CMS access requires an Admin account.");
  } catch (error) {
    console.error("Could not check the session with the backend:", error);
    return errorResponse(
      503,
      "The CMS could not check your session. Please try again in a moment.",
    );
  }
}

/** Returns null as soon as the body turns out to be larger than allowed. */
export async function readBody(
  request: Request,
  maxBytes: number,
): Promise<Uint8Array | null> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  if (request.body) {
    for await (const chunk of request.body) {
      size += chunk.byteLength;
      if (size > maxBytes) return null;
      chunks.push(chunk);
    }
  }
  return Buffer.concat(chunks);
}

const MAX_ENTRY_BYTES = 2 * 1024 * 1024;

export async function readEntryJson(
  request: Request,
): Promise<{ ok: true; data: unknown } | { ok: false; response: Response }> {
  const bytes = await readBody(request, MAX_ENTRY_BYTES);
  if (!bytes) {
    return { ok: false, response: errorResponse(413, "The content is too long.") };
  }
  try {
    return { ok: true, data: JSON.parse(new TextDecoder().decode(bytes)) };
  } catch {
    return { ok: false, response: errorResponse(400, "Invalid request.") };
  }
}

export function saveResponse(
  type: ContentType,
  result: SaveResult,
  successStatus = 200,
): Response {
  if (result.ok) {
    return Response.json({ entry: result.entry }, { status: successStatus });
  }
  switch (result.reason) {
    case "not_found":
      return errorResponse(404, `This ${type} no longer exists.`);
    case "slug_taken":
      return errorResponse(
        409,
        `Another ${type} already uses this URL slug. Choose another one.`,
      );
    case "version_conflict":
      return errorResponse(
        409,
        `This ${type} was changed in another tab or by someone else. Copy your changes, then reload the page.`,
      );
  }
}
