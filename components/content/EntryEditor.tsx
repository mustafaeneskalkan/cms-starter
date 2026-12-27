"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { createEntry, deleteEntry, updateEntry } from "@/lib/content/client";
import { slugify } from "@/lib/content/slug";
import {
  publicPath,
  type ContentStatus,
  type ContentType,
  type Entry,
} from "@/lib/content/types";
import RichTextEditor from "./RichTextEditor";
import { useUnsavedChangesWarning } from "./useUnsavedChangesWarning";

const EMPTY_BODY = { type: "doc", content: [{ type: "paragraph" }] };

const inputClass =
  "w-full rounded-md border border-foreground/15 bg-background px-3 py-2 text-sm outline-none focus:border-foreground/40";
const primaryButtonClass =
  "rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60";
const secondaryButtonClass =
  "rounded-md border border-foreground/15 px-4 py-2 text-sm text-foreground hover:bg-foreground/5 disabled:cursor-not-allowed disabled:opacity-60";

export default function EntryEditor({
  type,
  initialEntry,
}: {
  type: ContentType;
  /** Leave out to create a new entry. */
  initialEntry?: Entry;
}) {
  const router = useRouter();
  const [saved, setSaved] = useState(initialEntry);
  const [title, setTitle] = useState(initialEntry?.title ?? "");
  const [slug, setSlug] = useState(initialEntry?.slug ?? "");
  // A new entry's slug follows its title until it is edited by hand.
  const [slugEdited, setSlugEdited] = useState(Boolean(initialEntry));
  const [excerpt, setExcerpt] = useState(initialEntry?.excerpt ?? "");
  const [body, setBody] = useState(initialEntry?.body ?? EMPTY_BODY);

  const [changed, setChanged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useUnsavedChangesWarning(changed);

  const published = saved?.status === "published";
  const disabled = busy || uploading;

  async function save(status: ContentStatus) {
    setError(null);
    setBusy(true);
    const input = {
      title,
      slug: slug || slugify(title),
      excerpt,
      body,
      status,
    };
    const result = saved
      ? await updateEntry(saved, input)
      : await createEntry(type, input);

    if (!result.ok) {
      setBusy(false);
      setError(result.message);
      return;
    }

    setChanged(false);
    const { entry } = result.data;
    if (!saved) {
      // Stays busy, so that nothing typed while the page changes gets lost.
      router.replace(`/cms/${type}s/${entry.id}`);
      return;
    }
    setSaved(entry);
    setTitle(entry.title);
    setSlug(entry.slug);
    setExcerpt(entry.excerpt);
    setBusy(false);
  }

  async function handleDelete() {
    if (!saved) return;
    setError(null);
    setBusy(true);
    const result = await deleteEntry(saved.id);
    if (!result.ok) {
      setBusy(false);
      setConfirmingDelete(false);
      setError(result.message);
      return;
    }
    setChanged(false);
    router.replace(`/cms/${type}s`);
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!disabled) void save(saved?.status ?? "draft");
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-3xl space-y-6">
      <div className="space-y-1">
        <Link
          href={`/cms/${type}s`}
          className="text-sm text-foreground/70 hover:text-foreground"
        >
          ← All {type}s
        </Link>
        <h1 className="text-2xl font-bold text-foreground">
          {saved ? `Edit ${type}` : `New ${type}`}
        </h1>
        <p role="status" className="text-sm text-foreground/70">
          {saved
            ? `${published ? "Published" : "Draft"}, last saved ${new Date(saved.updatedAt).toLocaleString()}`
            : "Not saved yet"}
          {changed && saved && " (unsaved changes)"}
        </p>
      </div>

      {/* Locks every field while saving. */}
      <fieldset
        disabled={busy}
        inert={busy}
        className="min-w-0 space-y-6"
        onChange={() => setChanged(true)}
      >
        <div className="space-y-1">
          <label htmlFor="title" className="text-sm font-medium">
            Title
          </label>
          <input
            id="title"
            required
            maxLength={200}
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              if (!slugEdited) setSlug(slugify(event.target.value));
            }}
            className={inputClass}
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="slug" className="text-sm font-medium">
            URL slug
          </label>
          <input
            id="slug"
            value={slug}
            onChange={(event) => {
              setSlug(event.target.value);
              setSlugEdited(event.target.value !== "");
            }}
            aria-describedby="slug-hint"
            className={inputClass}
          />
          <p id="slug-hint" className="text-xs text-foreground/60">
            Public address: {publicPath(type, slug || "…")}
          </p>
        </div>

        <div className="space-y-1">
          <label htmlFor="excerpt" className="text-sm font-medium">
            Summary
          </label>
          <textarea
            id="excerpt"
            rows={2}
            maxLength={500}
            value={excerpt}
            onChange={(event) => setExcerpt(event.target.value)}
            aria-describedby="excerpt-hint"
            className={inputClass}
          />
          <p id="excerpt-hint" className="text-xs text-foreground/60">
            {type === "post"
              ? "Optional. Shown in the list of posts and in search results."
              : "Optional. Shown in search results."}
          </p>
        </div>

        <div className="space-y-1">
          <span id="body-label" className="text-sm font-medium">
            Content
          </span>
          <RichTextEditor
            initialBody={initialEntry?.body}
            labelledBy="body-label"
            onChange={(updated) => {
              setBody(updated);
              setChanged(true);
            }}
            onUploadingChange={setUploading}
          />
        </div>
      </fieldset>

      {error && (
        <p
          role="alert"
          className="rounded-md border border-foreground/15 px-3 py-2 text-sm text-foreground"
        >
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={disabled}
          className={published ? primaryButtonClass : secondaryButtonClass}
        >
          {published ? "Update" : "Save draft"}
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => void save(published ? "draft" : "published")}
          className={published ? secondaryButtonClass : primaryButtonClass}
        >
          {published ? "Unpublish" : "Publish"}
        </button>
        {saved && published && (
          <a
            href={publicPath(type, saved.slug)}
            target="_blank"
            rel="noopener"
            className="text-sm underline underline-offset-2"
          >
            View {type}
          </a>
        )}
        {saved && (
          <div className="ml-auto flex items-center gap-3 text-sm">
            {confirmingDelete ? (
              <>
                <span>Delete this {type} for good?</span>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => void handleDelete()}
                  className="font-medium underline"
                >
                  Delete
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => setConfirmingDelete(false)}
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={disabled}
                onClick={() => setConfirmingDelete(true)}
                className="text-foreground/70 hover:text-foreground"
              >
                Delete {type}
              </button>
            )}
          </div>
        )}
      </div>
    </form>
  );
}
