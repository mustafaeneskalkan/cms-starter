"use client";

import { Selection } from "@tiptap/pm/state";
import {
  EditorContent,
  useEditor,
  useEditorState,
  type Editor,
  type JSONContent,
} from "@tiptap/react";
import React, { useRef, useState } from "react";
import { uploadImage } from "@/lib/content/client";
import { contentExtensions } from "@/lib/content/extensions";

const IMAGE_TYPES = "image/png,image/jpeg,image/gif,image/webp,image/avif";

/** Leaves images unselected, because typing or pasting replaces a selection. */
function insertImageAtCursor(editor: Editor, src: string) {
  const moveCursorPastSelection = () =>
    editor.commands.command(({ tr }) => {
      tr.setSelection(Selection.near(tr.selection.$to, 1));
      return true;
    });

  if (editor.isActive("image")) moveCursorPastSelection();
  editor.commands.insertContent({ type: "image", attrs: { src } });
  // A separate step: the editor first adds a paragraph if the image came last.
  moveCursorPastSelection();
}

function ToolbarButton({
  label,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string;
  /** Leave out for buttons that do something once instead of toggling. */
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      // Keep the focus and the selection in the text.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={`h-8 min-w-8 rounded px-2 text-sm disabled:cursor-not-allowed disabled:opacity-40 ${
        active
          ? "bg-foreground text-background"
          : "text-foreground/80 hover:bg-foreground/10"
      }`}
    >
      {children}
    </button>
  );
}

function LinkForm({
  editor,
  initialUrl,
  onClose,
}: {
  editor: Editor;
  initialUrl: string;
  onClose: () => void;
}) {
  const [url, setUrl] = useState(initialUrl);
  const [invalid, setInvalid] = useState(false);

  function applyLink() {
    const trimmed = url.trim();
    if (!trimmed) return;
    // "example.com/page" would otherwise be a path on this site.
    const href = /^[\w-]+(\.[\w-]+)+([/?#:]|$)/.test(trimmed)
      ? `https://${trimmed}`
      : trimmed;

    const chain = editor.chain().focus().extendMarkRange("link");
    const applied =
      editor.state.selection.empty && !initialUrl
        ? editor.can().setLink({ href }) &&
          chain
            .insertContent({
              type: "text",
              text: trimmed,
              marks: [{ type: "link", attrs: { href } }],
            })
            .run()
        : chain.setLink({ href }).run();
    if (applied) onClose();
    else setInvalid(true);
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Enter") {
      // This sits inside the entry's form, which must not be submitted.
      event.preventDefault();
      applyLink();
    } else if (event.key === "Escape") {
      onClose();
      editor.commands.focus();
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-foreground/10 px-3 py-2 text-sm">
      <label htmlFor="link-url">Link address</label>
      <input
        id="link-url"
        autoFocus
        value={url}
        onChange={(event) => {
          setUrl(event.target.value);
          setInvalid(false);
        }}
        onKeyDown={handleKeyDown}
        placeholder="https://"
        className="h-8 min-w-0 flex-1 rounded-md border border-foreground/15 bg-background px-2 outline-none focus:border-foreground/40"
      />
      <button type="button" onClick={applyLink} className="font-medium">
        Apply
      </button>
      {initialUrl && (
        <button
          type="button"
          onClick={() => {
            editor.chain().focus().extendMarkRange("link").unsetLink().run();
            onClose();
          }}
        >
          Remove link
        </button>
      )}
      <button type="button" onClick={onClose}>
        Cancel
      </button>
      {invalid && (
        <p role="alert" className="w-full">
          This address can’t be used here. Use a web address, an email address
          starting with mailto:, or a path on this site.
        </p>
      )}
    </div>
  );
}

// Separate from RichTextEditor because useEditorState only starts following an
// editor that exists when it is first called.
function Toolbar({
  editor,
  uploading,
  onAddImage,
}: {
  editor: Editor;
  uploading: boolean;
  onAddImage: () => void;
}) {
  const [linkFormOpen, setLinkFormOpen] = useState(false);
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      bold: current.isActive("bold"),
      italic: current.isActive("italic"),
      strike: current.isActive("strike"),
      code: current.isActive("code"),
      heading2: current.isActive("heading", { level: 2 }),
      heading3: current.isActive("heading", { level: 3 }),
      bulletList: current.isActive("bulletList"),
      orderedList: current.isActive("orderedList"),
      blockquote: current.isActive("blockquote"),
      codeBlock: current.isActive("codeBlock"),
      link: current.isActive("link"),
      linkUrl: String(current.getAttributes("link").href ?? ""),
      image: current.isActive("image"),
      imageAlt: String(current.getAttributes("image").alt ?? ""),
      canUndo: current.can().undo(),
      canRedo: current.can().redo(),
    }),
  });

  const run = () => editor.chain().focus();

  return (
    <div className="sticky top-0 z-10 rounded-t-md bg-background">
      <div
        role="group"
        aria-label="Formatting"
        className="flex flex-wrap gap-1 border-b border-foreground/10 p-2"
      >
        <ToolbarButton
          label="Heading"
          active={state.heading2}
          onClick={() => run().toggleHeading({ level: 2 }).run()}
        >
          H2
        </ToolbarButton>
        <ToolbarButton
          label="Subheading"
          active={state.heading3}
          onClick={() => run().toggleHeading({ level: 3 }).run()}
        >
          H3
        </ToolbarButton>
        <ToolbarButton
          label="Bold"
          active={state.bold}
          onClick={() => run().toggleBold().run()}
        >
          <strong>B</strong>
        </ToolbarButton>
        <ToolbarButton
          label="Italic"
          active={state.italic}
          onClick={() => run().toggleItalic().run()}
        >
          <em>I</em>
        </ToolbarButton>
        <ToolbarButton
          label="Strikethrough"
          active={state.strike}
          onClick={() => run().toggleStrike().run()}
        >
          <s>S</s>
        </ToolbarButton>
        <ToolbarButton
          label="Inline code"
          active={state.code}
          onClick={() => run().toggleCode().run()}
        >
          <code>{"<>"}</code>
        </ToolbarButton>
        <ToolbarButton
          label="Bulleted list"
          active={state.bulletList}
          onClick={() => run().toggleBulletList().run()}
        >
          • List
        </ToolbarButton>
        <ToolbarButton
          label="Numbered list"
          active={state.orderedList}
          onClick={() => run().toggleOrderedList().run()}
        >
          1. List
        </ToolbarButton>
        <ToolbarButton
          label="Quote"
          active={state.blockquote}
          onClick={() => run().toggleBlockquote().run()}
        >
          Quote
        </ToolbarButton>
        <ToolbarButton
          label="Code block"
          active={state.codeBlock}
          onClick={() => run().toggleCodeBlock().run()}
        >
          Code
        </ToolbarButton>
        <ToolbarButton
          label="Divider"
          onClick={() => run().setHorizontalRule().run()}
        >
          Divider
        </ToolbarButton>
        <ToolbarButton
          label="Link"
          active={state.link}
          onClick={() => setLinkFormOpen(true)}
        >
          Link
        </ToolbarButton>
        <ToolbarButton
          label="Add image"
          disabled={uploading}
          onClick={onAddImage}
        >
          {uploading ? "Uploading…" : "Image"}
        </ToolbarButton>
        <ToolbarButton
          label="Undo"
          disabled={!state.canUndo}
          onClick={() => run().undo().run()}
        >
          Undo
        </ToolbarButton>
        <ToolbarButton
          label="Redo"
          disabled={!state.canRedo}
          onClick={() => run().redo().run()}
        >
          Redo
        </ToolbarButton>
      </div>

      {linkFormOpen && (
        <LinkForm
          // Start over when the cursor moves to another link.
          key={state.linkUrl}
          editor={editor}
          initialUrl={state.linkUrl}
          onClose={() => setLinkFormOpen(false)}
        />
      )}

      {state.image && (
        <div className="flex items-center gap-2 border-b border-foreground/10 px-3 py-2 text-sm">
          <label htmlFor="image-alt">Image description</label>
          <input
            id="image-alt"
            value={state.imageAlt}
            onChange={(event) =>
              editor.commands.updateAttributes("image", {
                alt: event.target.value,
              })
            }
            onKeyDown={(event) => {
              if (event.key === "Enter") event.preventDefault();
            }}
            placeholder="For people who can’t see the image"
            className="h-8 min-w-0 flex-1 rounded-md border border-foreground/15 bg-background px-2 outline-none focus:border-foreground/40"
          />
        </div>
      )}
    </div>
  );
}

export default function RichTextEditor({
  initialBody,
  labelledBy,
  onChange,
  onUploadingChange,
}: {
  initialBody?: JSONContent;
  labelledBy: string;
  onChange: (body: JSONContent) => void;
  onUploadingChange: (uploading: boolean) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const editor = useEditor({
    extensions: contentExtensions,
    content: initialBody,
    // The server cannot render the editor.
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: "rich-text min-h-80 px-4 py-3 outline-none",
        role: "textbox",
        "aria-multiline": "true",
        "aria-labelledby": labelledBy,
      },
      handlePaste: (_view, event) => {
        // Office apps also put a picture of copied text on the clipboard.
        if (event.clipboardData?.types.includes("text/html")) return false;
        return insertImages(event.clipboardData?.files);
      },
      handleDrop: (view, event, _slice, moved) => {
        if (moved || !event.dataTransfer?.files.length) return false;
        const position = view.posAtCoords({
          left: event.clientX,
          top: event.clientY,
        });
        event.preventDefault();
        if (position) editor?.commands.setTextSelection(position.pos);
        insertImages(event.dataTransfer.files);
        // Handled even without an image: the browser would open the file.
        return true;
      },
    },
    onUpdate: ({ editor: updated }) => onChange(updated.getJSON()),
  });

  function insertImages(files: FileList | null | undefined): boolean {
    const images = Array.from(files ?? []).filter((file) =>
      file.type.startsWith("image/"),
    );
    if (images.length === 0) return false;
    void uploadAll(images);
    return true;
  }

  async function uploadAll(images: File[]) {
    if (!editor) return;
    setUploadError(null);
    setUploading(true);
    onUploadingChange(true);

    for (const image of images) {
      const result = await uploadImage(image);
      if (editor.isDestroyed) return;
      if (!result.ok) {
        setUploadError(`${image.name} was not uploaded. ${result.message}`);
        break;
      }
      insertImageAtCursor(editor, result.data.src);
    }

    setUploading(false);
    onUploadingChange(false);
  }

  if (!editor) {
    return (
      <div className="min-h-80 rounded-md border border-foreground/15 px-4 py-3 text-sm text-foreground/70">
        Loading editor…
      </div>
    );
  }

  return (
    <div className="rounded-md border border-foreground/15 focus-within:border-foreground/40">
      <Toolbar
        editor={editor}
        uploading={uploading}
        onAddImage={() => fileInputRef.current?.click()}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept={IMAGE_TYPES}
        multiple
        hidden
        aria-label="Image files"
        onChange={(event) => {
          insertImages(event.target.files);
          // Allow choosing the same file again.
          event.target.value = "";
        }}
      />

      {uploadError && (
        <p
          role="alert"
          className="border-b border-foreground/10 px-4 py-2 text-sm"
        >
          {uploadError}
        </p>
      )}

      <EditorContent editor={editor} />
    </div>
  );
}
