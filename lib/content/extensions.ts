import Image from "@tiptap/extension-image";
import StarterKit from "@tiptap/starter-kit";

export const UPLOAD_PATH_PATTERN =
  /^\/uploads\/[0-9a-f-]{36}\.(?:png|jpg|gif|webp|avif)$/;

const UploadedImage = Image.extend({
  // Ignore images hosted elsewhere when pasting: the Content-Security-Policy
  // would block them. Markdown-style image input is off for the same reason.
  parseHTML() {
    return [{ tag: 'img[src^="/uploads/"]' }];
  },
  addInputRules() {
    return [];
  },
});

/**
 * Shared by the editor, the server-side validation and the public pages, so
 * that anything the editor can produce can also be saved and displayed.
 */
export const contentExtensions = [
  StarterKit.configure({
    // The title is the page's only h1.
    heading: { levels: [2, 3] },
    link: {
      openOnClick: false,
      HTMLAttributes: { target: null, rel: null },
    },
  }),
  UploadedImage,
];
