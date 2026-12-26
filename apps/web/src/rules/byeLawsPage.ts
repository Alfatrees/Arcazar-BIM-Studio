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

/** An order in English beside its original has a page of its own (B0.27 R15). */
const ORDER = /^\/bye-laws\/orders\/([^/]+)$/;

export function orderOf(path: string): string | null {
  const id = ORDER.exec(path)?.[1];
  if (id === undefined) return null;
  try {
    return decodeURIComponent(id);
  } catch {
    return null; // Not an address of ours.
  }
}

/** Opens an order, at one of its items where one is named. */
export function openOrder(order: string, item?: number): void {
  const at = item === undefined ? "" : `#item-${String(item)}`;
  const address = `${BYE_LAWS}/orders/${encodeURIComponent(order)}${at}`;
  history.pushState({ from: location.pathname }, "", address);
  dispatchEvent(new PopStateEvent("popstate"));
}
