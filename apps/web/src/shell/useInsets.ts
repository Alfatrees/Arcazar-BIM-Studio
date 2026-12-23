/**
 * Keeps a window's own bar and the map's credit clear of the panels over it (B0.23 R4): the
 * panels' real sizes, as `--inset-left`, `--inset-right` and `--inset-bottom` on the window, for
 * whatever is drawn inside it, whatever opens,
 * closes or changes its size.
 */
import { useLayoutEffect, type RefObject } from "react";
import { panelInsets } from "./insets.js";

export function useInsets(window: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const el = window.current;
    const workspace = el?.closest(".workspace");
    if (el == null || workspace == null) return;
    const bar = el.querySelector<HTMLElement>(".window-bar");
    const place = () => {
      const inset = panelInsets(el);
      el.style.setProperty("--inset-left", `${String(inset.left)}px`);
      el.style.setProperty("--inset-right", `${String(inset.right)}px`);
      el.style.setProperty("--inset-bottom", `${String(inset.bottom)}px`);
      // The window's own bar takes two lines where it is short of width.
      if (bar !== null) el.style.setProperty("--bar-height", `${String(bar.offsetHeight)}px`);
    };
    const sizes = new ResizeObserver(place);
    // Panels stand in the docks' columns, never deeper.
    const comings = new MutationObserver(() => {
      watch();
    });
    const watch = () => {
      sizes.disconnect();
      comings.disconnect();
      sizes.observe(el);
      if (bar !== null) sizes.observe(bar);
      for (const p of workspace.querySelectorAll("[data-panel]")) sizes.observe(p);
      comings.observe(workspace, { childList: true });
      for (const c of workspace.querySelectorAll(".docks, .dock-column, .dock-column-foot")) {
        comings.observe(c, { childList: true });
      }
      place();
    };
    watch();
    return () => {
      sizes.disconnect();
      comings.disconnect();
    };
  }, [window]);
}
