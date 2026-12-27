import { useEffect } from "react";

const MESSAGE = "You have unsaved changes. Leave without saving?";

/** Asks before a reload, a closed tab or a clicked link discards changes. */
export function useUnsavedChangesWarning(hasChanges: boolean): void {
  useEffect(() => {
    if (!hasChanges) return;

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
    }

    // Links navigate on the client, which fires no beforeunload event.
    function handleClick(event: MouseEvent) {
      const opensElsewhere =
        event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey;
      if (opensElsewhere || !(event.target instanceof Element)) return;

      const link = event.target.closest("a[href]");
      if (!link || link.getAttribute("target") === "_blank") return;
      // Links inside the text being edited do not navigate.
      if (link.closest("[contenteditable=true]")) return;

      if (!window.confirm(MESSAGE)) {
        event.preventDefault();
        event.stopPropagation();
      }
    }

    window.addEventListener("beforeunload", handleBeforeUnload);
    document.addEventListener("click", handleClick, true);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      document.removeEventListener("click", handleClick, true);
    };
  }, [hasChanges]);
}
