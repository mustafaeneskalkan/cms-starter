import { getSchema } from "@tiptap/core";
import { Node } from "@tiptap/pm/model";
import { contentExtensions, UPLOAD_PATH_PATTERN } from "./extensions";
import { slugProblem } from "./slug";
import {
  CONTENT_STATUSES,
  type ContentStatus,
  type ContentType,
  type EntryInput,
} from "./types";

const MAX_TITLE_LENGTH = 200;
const MAX_EXCERPT_LENGTH = 500;

type Validated<T> = { ok: true; data: T } | { ok: false; message: string };

const schema = getSchema(contentExtensions);

function fail(message: string): { ok: false; message: string } {
  return { ok: false, message };
}

function parseBody(value: unknown): Validated<EntryInput["body"]> {
  try {
    const doc = Node.fromJSON(schema, value);
    doc.check();
    if (doc.type !== schema.topNodeType) return fail("The content is not valid.");

    let foreignImage = false;
    doc.descendants((node) => {
      if (
        node.type.name === "image" &&
        !UPLOAD_PATH_PATTERN.test(String(node.attrs.src))
      ) {
        foreignImage = true;
      }
    });
    if (foreignImage) return fail("Images must be uploaded to the CMS first.");

    return { ok: true, data: doc.toJSON() };
  } catch {
    return fail("The content is not valid.");
  }
}

export function parseEntryInput(
  type: ContentType,
  value: unknown,
): Validated<EntryInput> {
  if (!value || typeof value !== "object") return fail("Invalid request.");
  const { title, slug, excerpt, body, status } = value as Record<
    string,
    unknown
  >;

  if (typeof title !== "string" || !title.trim()) return fail("Enter a title.");
  if (title.trim().length > MAX_TITLE_LENGTH) {
    return fail(`The title can be at most ${MAX_TITLE_LENGTH} characters.`);
  }
  if (typeof slug !== "string") return fail("Enter a URL slug.");
  const problem = slugProblem(type, slug);
  if (problem) return fail(problem);
  if (typeof excerpt !== "string") return fail("Invalid summary.");
  if (excerpt.trim().length > MAX_EXCERPT_LENGTH) {
    return fail(`The summary can be at most ${MAX_EXCERPT_LENGTH} characters.`);
  }
  if (!CONTENT_STATUSES.includes(status as ContentStatus)) {
    return fail("Invalid status.");
  }

  const parsedBody = parseBody(body);
  if (!parsedBody.ok) return parsedBody;

  return {
    ok: true,
    data: {
      title: title.trim(),
      slug,
      excerpt: excerpt.trim(),
      body: parsedBody.data,
      status: status as ContentStatus,
    },
  };
}
