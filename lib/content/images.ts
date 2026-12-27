import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { dataDir } from "./dataDir";
import { UPLOAD_PATH_PATTERN } from "./extensions";

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

const CONTENT_TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  avif: "image/avif",
};

/**
 * Goes by the file's first bytes, because the browser's content type is only a
 * claim. SVG is left out on purpose: it can contain scripts.
 */
export function imageExtension(bytes: Uint8Array): string | null {
  const ascii = (start: number, end: number) =>
    String.fromCharCode(...bytes.subarray(start, end));

  if (bytes[0] === 0x89 && ascii(1, 8) === "PNG\r\n\x1a\n") return "png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (["GIF87a", "GIF89a"].includes(ascii(0, 6))) return "gif";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  if (ascii(4, 8) === "ftyp" && ["avif", "avis"].includes(ascii(8, 12))) {
    return "avif";
  }
  return null;
}

/** Returns the image's public path, or null if it is not a supported image. */
export async function saveImage(bytes: Uint8Array): Promise<string | null> {
  const extension = imageExtension(bytes);
  if (!extension) return null;

  const directory = path.join(dataDir(), "uploads");
  const name = `${randomUUID()}.${extension}`;
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, name), bytes, { flag: "wx" });
  return `/uploads/${name}`;
}

export async function readImage(
  name: string,
): Promise<{ bytes: Uint8Array<ArrayBuffer>; contentType: string } | null> {
  // Also keeps the path inside the uploads folder.
  if (!UPLOAD_PATH_PATTERN.test(`/uploads/${name}`)) return null;
  try {
    const file = await readFile(path.join(dataDir(), "uploads", name));
    return {
      bytes: new Uint8Array(file),
      contentType: CONTENT_TYPES[path.extname(name).slice(1)],
    };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}
