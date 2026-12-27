import type { NextRequest } from "next/server";
import {
  errorResponse,
  readEntryJson,
  rejectNonAdmin,
  saveResponse,
} from "@/lib/content/http";
import { createEntry, listEntries } from "@/lib/content/store";
import { CONTENT_TYPES, type ContentType } from "@/lib/content/types";
import { parseEntryInput } from "@/lib/content/validate";

function requestedType(request: NextRequest): ContentType | undefined {
  const type = request.nextUrl.searchParams.get("type");
  return CONTENT_TYPES.find((known) => known === type);
}

export async function GET(request: NextRequest) {
  const rejection = await rejectNonAdmin(request);
  if (rejection) return rejection;

  const type = requestedType(request);
  if (!type) return errorResponse(400, "Unknown content type.");
  return Response.json({ entries: listEntries(type) });
}

export async function POST(request: NextRequest) {
  const rejection = await rejectNonAdmin(request);
  if (rejection) return rejection;

  const type = requestedType(request);
  if (!type) return errorResponse(400, "Unknown content type.");

  const json = await readEntryJson(request);
  if (!json.ok) return json.response;
  const input = parseEntryInput(type, json.data);
  if (!input.ok) return errorResponse(400, input.message);

  return saveResponse(type, createEntry(type, input.data), 201);
}
