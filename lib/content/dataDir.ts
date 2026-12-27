import path from "node:path";

/** Holds the content database and the uploaded images. Back this folder up. */
export function dataDir(): string {
  return path.resolve(
    /* turbopackIgnore: true */ process.env.DATA_DIR || "data",
  );
}
