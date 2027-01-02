/** What only the window of the installed application does (B1.22): one more window of the same
 * session, and sending what is not saved yet before it closes. */
import { theShell } from "../auth/shell.js";
import { shellStore } from "./useShell.js";

/** How long a closing window waits for its changes to be saved. What is still not sent then stays
 * in this computer's store and is sent at the next start. The shell itself waits 10 seconds. */
const SAVE_MS = 8_000;

/** Opens one more window on the page that this one shows (R21). */
export function openNewWindow(): void {
  void theShell()?.newWindow(location.pathname);
}

/** True once every change is saved, or the time is over. */
export function savedOrLate(wait = SAVE_MS): Promise<boolean> {
  return new Promise((done) => {
    const look = () => {
      if (shellStore.getState().link.unsent > 0) return;
      clearTimeout(late);
      stop();
      done(true);
    };
    const stop = shellStore.subscribe(look);
    const late = setTimeout(() => {
      stop();
      done(true);
    }, wait);
    look();
  });
}

/** Begins all of it; gives how to end it. In a browser it does nothing. */
export function installedWindow(): (() => void) | undefined {
  const shell = theShell();
  if (shell === null) return undefined;
  shell.onClosing(() => savedOrLate());
  const onKey = (e: KeyboardEvent) => {
    if (e.key.toLowerCase() !== "n" || !e.ctrlKey || !e.shiftKey || e.altKey) return;
    e.preventDefault();
    openNewWindow();
  };
  window.addEventListener("keydown", onKey);
  return () => {
    window.removeEventListener("keydown", onKey);
  };
}
