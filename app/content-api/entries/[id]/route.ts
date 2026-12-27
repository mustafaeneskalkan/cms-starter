import type { NextRequest } from "next/server";
import {
  errorResponse,
  readEntryJson,
  rejectNonAdmin,
  saveResponse,
} from "@/lib/content/http";
import { deleteEntry, getEntry, updateEntry } from "@/lib/content/store";
import { parseEntryInput } from "@/lib/content/validate";

type Context = RouteContext<"/content-api/entries/[id]">;

const NOT_FOUND = "This entry no longer exists.";

export async function GET(request: NextRequest, { params }: Context) {
  const rejection = await rejectNonAdmin(request);
  if (rejection) return rejection;

  const entry = getEntry((await params).id);
  return entry ? Response.json({ entry }) : errorResponse(404, NOT_FOUND);
}

export async function PUT(request: NextRequest, { params }: Context) {
  const rejection = await rejectNonAdmin(request);
  if (rejection) return rejection;

  const existing = getEntry((await params).id);
  if (!existing) return errorResponse(404, NOT_FOUND);

  const json = await readEntryJson(request);
  if (!json.ok) return json.response;
  const input = parseEntryInput(existing.type, json.data);
  if (!input.ok) return errorResponse(400, input.message);
  const { version } = json.data as { version?: unknown };
  if (typeof version !== "number" || !Number.isInteger(version)) {
    return errorResponse(400, "Invalid request.");
  }

  return saveResponse(
    existing.type,
    updateEntry(existing.id, version, input.data),
  );
}

export async function DELETE(request: NextRequest, { params }: Context) {
  const rejection = await rejectNonAdmin(request);
  if (rejection) return rejection;

  return deleteEntry((await params).id)
    ? Response.json({ deleted: true })
    : errorResponse(404, NOT_FOUND);
}
