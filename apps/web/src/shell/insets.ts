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

export function panelInsets(window: HTMLElement): Insets {
  const r = window.getBoundingClientRect();
  const insets = { left: 0, right: 0, top: 0, bottom: 0 };
  for (const p of document.querySelectorAll<HTMLElement>("[data-panel]")) {
    const b = p.getBoundingClientRect();
    if (b.width === 0 || b.right <= r.left || b.left >= r.right) continue;
    if (b.bottom <= r.top || b.top >= r.bottom) continue;
    if (b.left + b.width / 2 < r.left + r.width / 2) {
      insets.left = Math.max(insets.left, b.right - r.left);
    } else insets.right = Math.max(insets.right, r.right - b.left);
  }
  return insets;
}

/** The same for zoom-to-fit, which also keeps clear of the window's own bar at its foot, and of
 * as much at its head, where a tool's options stand. */
export function fitInsets(window: HTMLElement): Insets {
  const bar = window.closest(".window")?.querySelector(".window-bar")?.getBoundingClientRect();
  const foot = bar === undefined ? 0 : Math.max(0, window.getBoundingClientRect().bottom - bar.top);
  return { ...panelInsets(window), top: foot, bottom: foot };
}
