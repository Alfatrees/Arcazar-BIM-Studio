/** B0.20 module D: the address of the bye-law database, and the way there and back. */
export const BYE_LAWS = "/bye-laws";

/** Opens the bye-law database from any page; the application follows the browser's address. */
export function openByeLaws(): void {
  history.pushState({ from: location.pathname }, "", BYE_LAWS);
  dispatchEvent(new PopStateEvent("popstate"));
}

/** The page the database was opened from, or the projects when it was opened by its address. */
export function byeLawsFrom(): string {
  const from = (history.state as { from?: unknown } | null)?.from;
  return typeof from === "string" ? from : "/";
}
