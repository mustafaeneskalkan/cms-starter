"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchEntry } from "@/lib/content/client";
import type { ContentType, Entry } from "@/lib/content/types";
import EntryEditor from "./EntryEditor";

export default function EditEntry({
  type,
  id,
}: {
  type: ContentType;
  id: string;
}) {
  const [entry, setEntry] = useState<Entry | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const result = await fetchEntry(id);
      if (cancelled) return;
      if (!result.ok) setError(result.message);
      else if (result.data.entry.type !== type) {
        setError(`This is not a ${type}.`);
      } else setEntry(result.data.entry);
    })();

    return () => {
      cancelled = true;
    };
  }, [id, type]);

  if (error) {
    return (
      <div className="space-y-4 text-sm text-foreground">
        <p role="alert">{error}</p>
        <Link href={`/cms/${type}s`} className="underline">
          Back to {type}s
        </Link>
      </div>
    );
  }
  if (!entry) {
    return <p className="text-sm text-foreground/70">Loading {type}…</p>;
  }
  return <EntryEditor type={type} initialEntry={entry} />;
}
