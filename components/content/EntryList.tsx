"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchEntries } from "@/lib/content/client";
import type { ContentType, EntrySummary } from "@/lib/content/types";

export default function EntryList({ type }: { type: ContentType }) {
  const [entries, setEntries] = useState<EntrySummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const result = await fetchEntries(type);
      if (cancelled) return;
      if (result.ok) setEntries(result.data.entries);
      else setError(result.message);
    })();

    return () => {
      cancelled = true;
    };
  }, [type]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-foreground">
          {type === "post" ? "Posts" : "Pages"}
        </h1>
        <Link
          href={`/cms/${type}s/new`}
          className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background hover:opacity-90"
        >
          New {type}
        </Link>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-md border border-foreground/15 px-3 py-2 text-sm text-foreground"
        >
          {error}
        </p>
      )}

      {!entries && !error && (
        <p className="text-sm text-foreground/70">Loading {type}s…</p>
      )}

      {entries?.length === 0 && (
        <p className="rounded-lg border border-foreground/10 p-6 text-sm text-foreground/70">
          No {type}s yet. Create the first one with “New {type}”.
        </p>
      )}

      {entries && entries.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-foreground/10">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-foreground/10 text-foreground/60">
              <tr>
                <th className="px-4 py-3 font-medium">Title</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Last saved</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-foreground/10">
              {entries.map((entry) => (
                <tr key={entry.id}>
                  <td className="px-4 py-3">
                    <Link
                      href={`/cms/${type}s/${entry.id}`}
                      className="font-medium text-foreground hover:underline"
                    >
                      {entry.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-foreground/70">
                    {entry.status === "published" ? "Published" : "Draft"}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-foreground/70">
                    {new Date(entry.updatedAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
