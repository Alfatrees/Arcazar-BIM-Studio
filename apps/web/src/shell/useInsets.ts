/**
 * Keeps a window's own bar and the map's credit clear of the panels over it (B0.23 R4): the
 * panels' real widths, as `--inset-left` and `--inset-right` on the window, whatever opens,
 * closes or changes its size.
 */
import { useLayoutEffect, type RefObject } from "react";
import { panelInsets } from "./insets.js";

export function useInsets(window: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const el = window.current;
    const workspace = el?.closest(".workspace");
    if (el == null || workspace == null) return;
    const place = () => {
      const inset = panelInsets(el);
      el.style.setProperty("--inset-left", `${String(inset.left)}px`);
      el.style.setProperty("--inset-right", `${String(inset.right)}px`);
    };
    const sizes = new ResizeObserver(place);
    // Panels stand in the workspace itself or in its columns, never deeper.
    const comings = new MutationObserver(() => {
      watch();
    });
    const watch = () => {
      sizes.disconnect();
      comings.disconnect();
      sizes.observe(el);
      for (const p of workspace.querySelectorAll("[data-panel]")) sizes.observe(p);
      comings.observe(workspace, { childList: true });
      for (const c of workspace.querySelectorAll(".dock-column, .dock-column-foot")) {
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
