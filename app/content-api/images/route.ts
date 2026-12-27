import type { NextRequest } from "next/server";
import { errorResponse, readBody, rejectNonAdmin } from "@/lib/content/http";
import { MAX_IMAGE_BYTES, saveImage } from "@/lib/content/images";

/** Takes the image itself as the request body, not a multipart form. */
export async function POST(request: NextRequest) {
  const rejection = await rejectNonAdmin(request);
  if (rejection) return rejection;

  const bytes = await readBody(request, MAX_IMAGE_BYTES);
  if (!bytes) {
    return errorResponse(
      413,
      `Images can be at most ${MAX_IMAGE_BYTES / 1024 / 1024} MB.`,
    );
  }

  const src = await saveImage(bytes);
  if (!src) {
    return errorResponse(
      415,
      "This file can’t be used. Choose an undamaged PNG, JPEG, GIF, WebP or AVIF image.",
    );
  }
  return Response.json({ src }, { status: 201 });
}
