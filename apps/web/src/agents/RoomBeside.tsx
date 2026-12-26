/**
 * B0.27 R17: beside a proposal's figures stand the note of the bye-law and the map's credit, which
 * are never covered. This tells the frame at which side the figures leave no room for them; the
 * frame's style sheet then moves them.
 */
import { useLayoutEffect, type RefObject } from "react";
import { panelInsets } from "../shell/insets.js";
import { useShell } from "../shell/useShell.js";

export function RoomBeside({ chat }: { chat: RefObject<HTMLElement | null> }) {
  // Measured again when a panel opens, closes or is resized.
  useShell((s) => s.panels);
  useShell((s) => s.shelf);
  useShell((s) => s.parametersWidth);
  useLayoutEffect(() => {
    const frame = chat.current?.closest<HTMLElement>(".workspace");
    const stack = chat.current?.parentElement;
    if (frame == null || stack == null) return;
    const tell = () => {
      const [f, s] = [frame.getBoundingClientRect(), stack.getBoundingClientRect()];
      const over = panelInsets(frame);
      const style = getComputedStyle(frame);
      const px = (name: string) => Number.parseFloat(style.getPropertyValue(name));
      // As wide as a menu, with a space at each side: the note is, and the credit a little less.
      const need = px("--menu-width") + px("--space-7") * 2;
      frame.dataset.noteUp = String(
        s.left - f.left - Math.max(over.left, px("--frame-left")) < need,
      );
      frame.dataset.footUp = String(f.right - over.right - s.right < need);
    };
    const watch = new ResizeObserver(tell);
    watch.observe(frame);
    watch.observe(stack);
    tell();
    return () => {
      watch.disconnect();
      delete frame.dataset.noteUp;
      delete frame.dataset.footUp;
    };
  });
  return null;
}
