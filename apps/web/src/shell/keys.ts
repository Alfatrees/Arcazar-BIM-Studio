/** Undo and redo from the keyboard (B0.23 R3): Ctrl+Z, and Ctrl+Y or Ctrl+Shift+Z. */
export const HISTORY = { undo: "top-bar.top-bar.undo", redo: "top-bar.top-bar.redo" } as const;

type Keys = Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey">;

export function historyKey(e: Keys): keyof typeof HISTORY | null {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return null;
  const key = e.key.toLowerCase();
  if (key === "z") return e.shiftKey ? "redo" : "undo";
  return key === "y" && !e.shiftKey ? "redo" : null;
}

/** Whether a text is being typed there: a text box has its own undo. */
export function typing(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target instanceof HTMLInputElement) {
    return !["checkbox", "radio", "button", "range", "file"].includes(target.type);
  }
  return target instanceof HTMLTextAreaElement || target.isContentEditable;
}
