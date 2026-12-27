import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync, type SQLOutputValue } from "node:sqlite";
import { dataDir } from "./dataDir";
import type {
  ContentStatus,
  ContentType,
  Entry,
  EntryInput,
  EntrySummary,
} from "./types";

/**
 * All reads and writes of posts and pages. To move to another database,
 * reimplement the functions exported here.
 */

type Row = Record<string, SQLOutputValue>;

export type SaveResult =
  | { ok: true; entry: Entry }
  | { ok: false; reason: "not_found" | "slug_taken" | "version_conflict" };

const SUMMARY_COLUMNS =
  "id, type, title, slug, excerpt, status, version, created_at, updated_at, published_at";

// On globalThis, so that hot reloading in development does not open a new
// connection each time this module is reevaluated.
const globals = globalThis as typeof globalThis & {
  contentDb?: DatabaseSync;
};

function db(): DatabaseSync {
  if (globals.contentDb) return globals.contentDb;

  mkdirSync(dataDir(), { recursive: true });
  const database = new DatabaseSync(path.join(dataDir(), "content.db"));
  database.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS entries (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      slug TEXT NOT NULL,
      excerpt TEXT NOT NULL,
      body TEXT NOT NULL,
      status TEXT NOT NULL,
      version INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      published_at TEXT,
      UNIQUE (type, slug)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS entries_published
      ON entries (type, status, published_at);
  `);
  globals.contentDb = database;
  return database;
}

export function closeStore(): void {
  globals.contentDb?.close();
  globals.contentDb = undefined;
}

function toSummary(row: Row): EntrySummary {
  return {
    id: String(row.id),
    type: row.type as ContentType,
    title: String(row.title),
    slug: String(row.slug),
    excerpt: String(row.excerpt),
    status: row.status as ContentStatus,
    version: Number(row.version),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    publishedAt: row.published_at === null ? null : String(row.published_at),
  };
}

function toEntry(row: Row): Entry {
  return { ...toSummary(row), body: JSON.parse(String(row.body)) };
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Error && error.message.includes("UNIQUE constraint failed")
  );
}

export function listEntries(type: ContentType): EntrySummary[] {
  return db()
    .prepare(
      `SELECT ${SUMMARY_COLUMNS} FROM entries WHERE type = ? ORDER BY updated_at DESC`,
    )
    .all(type)
    .map(toSummary);
}

export function getEntry(id: string): Entry | null {
  const row = db().prepare("SELECT * FROM entries WHERE id = ?").get(id);
  return row ? toEntry(row) : null;
}

export function createEntry(type: ContentType, input: EntryInput): SaveResult {
  const id = randomUUID();
  const now = new Date().toISOString();
  try {
    db()
      .prepare(
        `INSERT INTO entries
           (id, type, title, slug, excerpt, body, status, version, created_at, updated_at, published_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
      )
      .run(
        id,
        type,
        input.title,
        input.slug,
        input.excerpt,
        JSON.stringify(input.body),
        input.status,
        now,
        now,
        input.status === "published" ? now : null,
      );
  } catch (error) {
    if (isUniqueViolation(error)) return { ok: false, reason: "slug_taken" };
    throw error;
  }
  return { ok: true, entry: getEntry(id)! };
}

export function updateEntry(
  id: string,
  expectedVersion: number,
  input: EntryInput,
): SaveResult {
  const now = new Date().toISOString();
  try {
    const { changes } = db()
      .prepare(
        `UPDATE entries
         SET title = ?, slug = ?, excerpt = ?, body = ?, status = ?,
             version = version + 1, updated_at = ?,
             published_at = COALESCE(published_at, ?)
         WHERE id = ? AND version = ?`,
      )
      .run(
        input.title,
        input.slug,
        input.excerpt,
        JSON.stringify(input.body),
        input.status,
        now,
        input.status === "published" ? now : null,
        id,
        expectedVersion,
      );
    const entry = getEntry(id);
    if (!entry) return { ok: false, reason: "not_found" };
    if (changes === 0) return { ok: false, reason: "version_conflict" };
    return { ok: true, entry };
  } catch (error) {
    if (isUniqueViolation(error)) return { ok: false, reason: "slug_taken" };
    throw error;
  }
}

export function deleteEntry(id: string): boolean {
  return db().prepare("DELETE FROM entries WHERE id = ?").run(id).changes > 0;
}

export function getPublishedEntry(
  type: ContentType,
  slug: string,
): Entry | null {
  const row = db()
    .prepare(
      "SELECT * FROM entries WHERE type = ? AND slug = ? AND status = 'published'",
    )
    .get(type, slug);
  return row ? toEntry(row) : null;
}

export function listPublishedPosts(options: {
  limit: number;
  offset: number;
}): EntrySummary[] {
  return db()
    .prepare(
      `SELECT ${SUMMARY_COLUMNS} FROM entries
       WHERE type = 'post' AND status = 'published'
       ORDER BY published_at DESC, id LIMIT ? OFFSET ?`,
    )
    .all(options.limit, options.offset)
    .map(toSummary);
}

export function listPublishedPages(): EntrySummary[] {
  return db()
    .prepare(
      `SELECT ${SUMMARY_COLUMNS} FROM entries
       WHERE type = 'page' AND status = 'published' ORDER BY title`,
    )
    .all()
    .map(toSummary);
}
