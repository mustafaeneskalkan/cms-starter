import type { JSONContent } from "@tiptap/core";
import { renderToReactElement } from "@tiptap/static-renderer/pm/react";
import { contentExtensions } from "@/lib/content/extensions";

/** Displays a saved TipTap document without loading the editor. */
export default function RichText({ body }: { body: JSONContent }) {
  return (
    <div className="rich-text">
      {renderToReactElement({ content: body, extensions: contentExtensions })}
    </div>
  );
}
