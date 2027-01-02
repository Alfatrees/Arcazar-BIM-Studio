/**
 * What the window of the installed application gives its page (B1.22): the shell of `apps/desktop`
 * puts it at `window.arcazarShell` before the page begins. In a browser there is none, and the page
 * works as it always did. No other file of the page reads it from the window.
 */

export interface DesktopShell {
  /** A code that signs this window in once, within 30 seconds. */
  sessionCode(): Promise<string>;
  /** Opens an address of the internet in the person's own browser. */
  openOutside(url: string): Promise<void>;
  /** Shows the data folder, or the folder of the logs. The shell knows where they are. */
  showFolder(which: "data" | "logs"): Promise<void>;
  /** Opens one more window of the same application, on a page of ours. */
  newWindow(path: string): Promise<void>;
  /** What to do when the person closes the window: true closes it, false keeps it open. The shell
   * asks the person itself when there is no answer within 10 seconds. */
  onClosing(told: () => Promise<boolean>): void;
}

/** The shell, or null in a browser. */
export function theShell(): DesktopShell | null {
  return (globalThis as { arcazarShell?: DesktopShell }).arcazarShell ?? null;
}
