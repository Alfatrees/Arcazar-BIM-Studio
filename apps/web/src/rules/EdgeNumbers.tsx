/**
 * B0.22 (R2): the numbers of the plot's edges over the plan. With no front marked they ask which
 * edge faces the road, and are buttons while Select is the tool, so they never take a drawing
 * tool's press. Otherwise they are plain numbers, shown only while the panel lists the edges.
 */
import { useLook } from "../views/look.js";
import { PlainButton } from "../design/parts.js";
import { useRef, type CSSProperties } from "react";
import { LEAST_PX, useSheet } from "../annotations/sheetStore.js";
import { useSheetChoice } from "../annotations/store.js";
import { layerShown } from "../shell/layers.js";
import { shellStore, useShell } from "../shell/useShell.js";
import { useModelTools } from "../state/modelContext.js";
import { frontMissing, setRoles } from "./edges.js";
import { markFront } from "./PlotSides.js";
import { useRules } from "./store.js";

type Point = [number, number];

/** A finger's size, px (`--touch`); less where two numbers stand closer. */
const TOUCH = 44;

/** The new screen: a letter for each side (B0.27 R1), in the middle of it as the core gives it. */
function SideLetters({ sp, selecting }: { sp: (p: Point) => Point; selecting: boolean }) {
  const tools = useModelTools();
  const sides = useRules((s) => s.sides);
  const listed = useRules((s) => s.edgesListed);
  const { labels } = useLook("plan");
  // The drawing's own text already names the sides, where it is on and large enough to be drawn.
  const on = useSheetChoice((s) => s.shown.sides) && labels;
  const height = useSheet((s) => s.answer?.height ?? 0);
  const [zero, one] = [sp([0, 0]), sp([1, 0])];
  const named = on && height * Math.hypot(one[0] - zero[0], one[1] - zero[1]) >= LEAST_PX;
  const busy = useRef(false);
  if (sides === null) return null;
  const asking = sides.front_needed && selecting;
  if (!asking && (!listed || named)) return null;
  // Inside the plot, beside the side: its own text stands outside.
  const at = sides.sides.map((s): Point => {
    const [x, y] = sp([s.at[0], s.at[1]]);
    const [x2, y2] = sp([s.at[0] - s.along[1], s.at[1] + s.along[0]]);
    const far = Math.hypot(x2 - x, y2 - y) || 1;
    return [x + ((x2 - x) / far) * (TOUCH / 2), y + ((y2 - y) / far) * (TOUCH / 2)];
  });
  const press = at.map((a) => {
    const near = at.filter((b) => b !== a).map((b) => Math.hypot(a[0] - b[0], a[1] - b[1]));
    return `${String(Math.min(TOUCH, ...near))}px`;
  });
  return (
    <div className="rules-edge-numbers">
      {asking && (
        <p
          style={{
            left: (Math.min(...at.map((a) => a[0])) + Math.max(...at.map((a) => a[0]))) / 2,
            top: Math.max(TOUCH, Math.min(...at.map((a) => a[1])) - 1.5 * TOUCH),
          }}
        >
          Which side is the front? Choose its letter.
        </p>
      )}
      {sides.sides.map((s, i) => {
        const [left, top] = at[i] ?? [0, 0];
        return asking ? (
          <PlainButton
            key={s.letter}
            style={{ left, top, "--press": press[i] } as CSSProperties}
            aria-label={`Side ${s.letter} is the front`}
            onPointerDown={(e) => {
              if (e.button === 0) e.stopPropagation();
            }}
            onClick={(e) => {
              if (tools === null || busy.current) return;
              busy.current = true;
              const plan = e.currentTarget.closest<HTMLElement>("[data-plan]");
              markFront(tools, s.edges[0] ?? 0, s.road_width ?? null)
                .then(() => plan?.focus())
                .catch((x: unknown) => {
                  shellStore.getState().setStatus(x instanceof Error ? x.message : String(x));
                })
                .finally(() => {
                  busy.current = false;
                });
            }}
          >
            {s.letter}
          </PlainButton>
        ) : (
          <span key={s.letter} style={{ left, top }} aria-label={`Side ${s.letter}`}>
            {s.letter}
          </span>
        );
      })}
    </div>
  );
}

export function EdgeNumbers(p: { sp: (p: Point) => Point; selecting: boolean }) {
  const newScreen = useShell((s) => s.newScreen);
  const shown = layerShown(useLook("plan").layers, "boundary");
  if (!newScreen) return <Numbers {...p} />;
  return shown ? <SideLetters {...p} /> : null;
}

function Numbers({ sp, selecting }: { sp: (p: Point) => Point; selecting: boolean }) {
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
