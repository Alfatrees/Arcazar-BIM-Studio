/**
 * The one shell store of the page, remembered in the browser's local storage, and the hook that
 * screens read it with.
 */
import { useStore } from "zustand";
import { createShellStore, type ShellState } from "./store.js";

export const shellStore = createShellStore(localStorage);

/** Reads part of the shell state; the screen redraws when that part changes. */
export function useShell<T>(select: (state: ShellState) => T): T {
  return useStore(shellStore, select);
}

/** Keeps the page's theme, density and motion attributes in step with the store. */
export function applyAppearance(state: ShellState): void {
  const root = document.documentElement;
  root.dataset.theme = state.theme;
  if (state.newScreen) root.dataset.look = "new";
  else delete root.dataset.look;
  root.dataset.density = state.density;
  root.dataset.reducedMotion = String(state.reducedMotion);
}
