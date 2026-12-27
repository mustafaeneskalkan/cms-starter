import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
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

/**
 * Uploads are public, so photos must not reveal where, when or with what device
 * they were taken. Encoding the image again drops everything but the picture,
 * including data that is not standard metadata, such as embedded videos.
 */
async function withoutMetadata(
  bytes: Uint8Array,
  extension: string,
): Promise<Uint8Array> {
  const animated = extension === "gif" || extension === "webp";
  // The orientation is metadata too, so turn the picture itself first.
  const image = sharp(bytes, { animated }).autoOrient();

  switch (extension) {
    case "jpg":
      return image.jpeg({ quality: 90 }).toBuffer();
    case "webp":
      return image.webp({ quality: 90 }).toBuffer();
    case "avif":
      // The default effort can take close to a minute for a phone photo.
      return image.avif({ quality: 70, effort: 1 }).toBuffer();
    case "gif":
      return image.gif().toBuffer();
    default:
      return image.png().toBuffer();
  }
}

/** Returns the image's public path, or null if it is not a supported image. */
export async function saveImage(
  original: Uint8Array,
): Promise<string | null> {
  const extension = imageExtension(original);
  if (!extension) return null;

  let bytes: Uint8Array;
  try {
    bytes = await withoutMetadata(original, extension);
  } catch (error) {
    // Damaged files, and pictures too large to decode safely.
    console.warn("Could not process an uploaded image:", error);
    return null;
  }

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
