/**
 * B0.22 (R2): the numbers of the plot's edges over the plan. With no front marked they ask which
 * edge faces the road, and are buttons while Select is the tool, so they never take a drawing
 * tool's press. Otherwise they are plain numbers, shown only while the panel lists the edges.
 */
import { PlainButton } from "../design/parts.js";
import { useRef, type CSSProperties } from "react";
import { layerShown } from "../shell/layers.js";
import { shellStore, useShell } from "../shell/useShell.js";
import { useModelTools } from "../state/modelContext.js";
import { frontMissing, setRoles } from "./edges.js";
import { useRules } from "./store.js";

type Point = [number, number];

/** A finger's size, px (`--touch`); less where two numbers stand closer. */
const TOUCH = 44;

export function EdgeNumbers({ sp, selecting }: { sp: (p: Point) => Point; selecting: boolean }) {
  const tools = useModelTools();
  const plot = useRules((s) => s.plot);
  const ruled = useRules((s) => s.results !== null);
  const listed = useRules((s) => s.edgesListed);
  const shown = useShell((s) => layerShown(s.layers, "boundary"));
  const busy = useRef(false);
  if (plot === null || !ruled || !shown) return null;
  const asking = frontMissing(plot.edges);
  if (!asking && !listed) return null;
  const corners = plot.outline.map(([x, y]) => sp([x, y]));
  const middles = corners.map(([x, y], i) => {
    const [x2, y2] = corners[(i + 1) % corners.length] ?? [x, y];
    return [(x + x2) / 2, (y + y2) / 2] as const;
  });
  const press = middles.map((a) => {
    const others = middles.filter((b) => b !== a);
    const near = others.map((b) => Math.hypot(a[0] - b[0], a[1] - b[1]));
    return `${String(Math.min(TOUCH, ...near))}px`;
  });
  const xs = corners.map((c) => c[0]);
  const ys = corners.map((c) => c[1]);
  const mark = (index: number, plan: HTMLElement | null) => {
    if (tools === null || busy.current) return;
    busy.current = true;
    setRoles(tools, plot, [{ index, role: "front" }])
      // The number pressed is gone: the plan takes the keyboard.
      .then(() => plan?.focus())
      .catch((e: unknown) => {
        shellStore.getState().setStatus(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        busy.current = false;
      });
  };
  return (
    <div className="rules-edge-numbers">
      {asking && selecting && (
        <p
          style={{
            left: (Math.min(...xs) + Math.max(...xs)) / 2,
            // Above the plot: over a narrow one it hid the numbers of the sides.
            top: Math.max(TOUCH, Math.min(...ys) - TOUCH),
          }}
        >
          Which edge faces the road? Choose its number.
        </p>
      )}
      {middles.map(([left, top], i) => {
        const name = `Edge ${String(i + 1)}`;
        return asking && selecting ? (
          <PlainButton
            key={i}
            style={{ left, top, "--press": press[i] } as CSSProperties}
            aria-label={`${name} faces the road`}
            // The plan takes every press for its own dragging, and the click with it.
            onPointerDown={(e) => {
              if (e.button === 0) e.stopPropagation();
            }}
            onClick={(e) => {
              mark(i, e.currentTarget.closest<HTMLElement>("[data-plan]"));
            }}
          >
            {i + 1}
          </PlainButton>
        ) : (
          <span key={i} style={{ left, top }} aria-label={name}>
            {i + 1}
          </span>
        );
      })}
    </div>
  );
}
