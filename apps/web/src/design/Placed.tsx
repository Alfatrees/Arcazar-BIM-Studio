/**
 * Holds a menu or a pop-up beside the control that opened it: below it where there is room, else
 * above it, and always inside the window. Its parent on the page is the opener's own box.
 */
import { useLayoutEffect, useRef, type ReactNode } from "react";

/** The least room kept to the edge of the window, in pixels. */
const EDGE = 4;

export function Placed({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const opener = el?.parentElement;
    if (el == null || opener == null) return;
    const place = () => {
      const o = opener.getBoundingClientRect();
      const width = el.offsetWidth;
      const height = el.scrollHeight;
      const below = window.innerHeight - o.bottom - EDGE * 2;
      const above = o.top - EDGE * 2;
      const down = height <= below || below >= above;
      const most = down ? below : above;
      const left = Math.max(EDGE, Math.min(o.left, window.innerWidth - width - EDGE));
      el.style.maxHeight = `${String(most)}px`;
      el.style.left = `${String(left)}px`;
      el.style.top = `${String(down ? o.bottom + EDGE : o.top - EDGE - Math.min(height, most))}px`;
    };
    place();
    const sizes = new ResizeObserver(place);
    sizes.observe(el);
    window.addEventListener("resize", place);
    return () => {
      sizes.disconnect();
      window.removeEventListener("resize", place);
    };
  }, []);
  return (
    <div ref={ref} className="placed">
      {children}
    </div>
  );
}
