/**
 * B0.5 T17 and T19: how far the docked panels cover a window from each side, measured on
 * screen, so that zoom-to-fit and the view cube keep clear of them.
 */
export interface Insets {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** The Programme is a view in a window of its own, not a panel over one (D-130); the comparison of
 * options stands before the windows and leaves nothing of them to keep clear. The new screen's
 * chat stands over the drawing, which does not move for it (B0.24 R17). */
const PANELS = '[data-panel]:not([data-panel="programme"]):not([data-panel="compare"]):not(.chat)';

export function panelInsets(window: HTMLElement): Insets {
  const r = window.getBoundingClientRect();
  const insets = { left: 0, right: 0, top: 0, bottom: 0 };
  for (const p of document.querySelectorAll<HTMLElement>(PANELS)) {
    const b = p.getBoundingClientRect();
    if (b.width === 0 || b.right <= r.left || b.left >= r.right) continue;
    if (b.bottom <= r.top || b.top >= r.bottom) continue;
    // The command line is a strip at the foot, between the two sides.
    // On a phone the new screen's panel takes the whole width, in the lower part of the page.
    const wide = b.left <= r.left && b.right >= r.right;
    if (p.dataset.panel === "commandLine" || wide) insets.bottom = r.bottom - b.top;
    else if (b.left + b.width / 2 < r.left + r.width / 2) {
      insets.left = Math.max(insets.left, b.right - r.left);
    } else insets.right = Math.max(insets.right, r.right - b.left);
  }
  return insets;
}

/** The same for zoom-to-fit, which also keeps clear of the window's own bar at its foot, and of
 * the bar's room at its head, where a tool's options stand. */
export function fitInsets(window: HTMLElement): Insets {
  const bar = window.closest(".window")?.querySelector(".window-bar")?.getBoundingClientRect();
  if (bar === undefined) {
    // The new screen's windows have no bar: a tool's options stand at the head and the folded chat,
    // or what the tool asks for, at the foot, each a control high. An open chat does not count:
    // the drawing does not move for it.
    const style = getComputedStyle(window);
    const row = Number.parseFloat(style.getPropertyValue("--control-height"));
    // The chat's line has an edge about it, and stands a little above the foot.
    const edge = Number.parseFloat(style.getPropertyValue("--space-3"));
    const over = panelInsets(window);
    return { ...over, top: row, bottom: over.bottom + row + edge };
  }
  const foot = Math.max(0, window.getBoundingClientRect().bottom - bar.top);
  // The bar stands above the command line, whose height belongs to the foot alone.
  const insets = panelInsets(window);
  return { ...insets, top: Math.max(0, foot - insets.bottom), bottom: foot };
}
