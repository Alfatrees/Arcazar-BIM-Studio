/**
 * B0.28 R2, R5, R9: the lines of sections and added elevations on the plan, each with its name and the way it looks. One in
 * hand can be moved by its ends and its middle, turned round, renamed, opened and deleted. Each
 * change is one command on release; no element of the model is touched by it.
 */
import { useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Button, Field, IconButton } from "../design/controls.js";
import { PlainButton } from "../design/parts.js";
import { showView } from "../shell/frame/views.js";
import { shellStore } from "../shell/useShell.js";
import type { View } from "../state/generated/core-api.js";
import { useModelTools } from "../state/modelContext.js";
import { dropView, keepView, placeOf, useViews, type Line } from "./store.js";

type Point = [number, number];
type Part = "start" | "end" | "all";

const say = (e: unknown) => {
  shellStore.getState().setStatus(e instanceof Error ? e.message : String(e));
};
/** The length of the arrows and of the line past them, px. */
const ARROW = 14;

/** A line on the screen, with an arrow at each end that points the way it looks: to its left. */
export function Cut({ at: [a, b], chosen = false }: { at: Line; chosen?: boolean }) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (long < 1) return null;
  const d: Point = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  // The screen's y goes down, so the left of the line is this.
  const left: Point = [d[1], -d[0]];
  const arrow = (p: Point) =>
    [
      [p[0] - d[0] * (ARROW / 2), p[1] - d[1] * (ARROW / 2)],
      [p[0] + d[0] * (ARROW / 2), p[1] + d[1] * (ARROW / 2)],
      [p[0] + left[0] * ARROW, p[1] + left[1] * ARROW],
    ]
      .map((q) => q.join(","))
      .join(" ");
  return (
    <>
      <line className="section-line" data-chosen={chosen} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
      <polygon className="section-arrow" data-chosen={chosen} points={arrow(a)} />
      <polygon className="section-arrow" data-chosen={chosen} points={arrow(b)} />
    </>
  );
}

const moved = ([a, b]: Line, part: Part, by: Point): Line => {
  const go = (p: Point): Point => [p[0] + by[0], p[1] + by[1]];
  return [part === "end" ? a : go(a), part === "start" ? b : go(b)];
};

interface PlanPlaces {
  /** A point of the site to the window's pixels. */
  sp: (p: Point) => Point;
  /** Where a pointer is on the site; snapped for an end of a line. */
  world: (e: { clientX: number; clientY: number }) => Point;
  snapped: (p: Point) => Point;
  /** How far one press of an arrow key moves, metres. */
  step: number;
  /** The names and the handles take no press while a tool is in hand. */
  free: boolean;
}

export function SectionLines({ sp, world, snapped, step, free }: PlanPlaces) {
  const tools = useModelTools();
  const list = useViews((s) => s.list);
  const chosen = useViews((s) => s.chosen);
  const [drag, setDrag] = useState<{ key: string; part: Part; from: Point; line: Line } | null>(
    null,
  );
  const sections = list.filter((v) => v.line != null);
  const lineOf = (v: View): Line => (drag?.key === v.key ? drag.line : (v.line as Line));
  const send = (v: View, line: Line) => {
    if (tools === null) return Promise.resolve();
    return keepView(tools, v, { place: placeOf(v.kind, line) }).catch(say);
  };

  const handle = (v: View, part: Part, name: string, at: Point): ReactNode => (
    <PlainButton
      key={part}
      className="plan-handle is-vertex"
      data-section-handle={part}
      aria-label={`${name} of ${v.name}: arrow keys`}
      style={{ left: at[0], top: at[1] }}
      onPointerDown={(e: PointerEvent<HTMLButtonElement>) => {
        if (e.button !== 0) return;
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        setDrag({ key: v.key, part, from: world(e), line: v.line as Line });
      }}
      onPointerMove={(e) => {
        if (drag === null) return;
        e.stopPropagation();
        const [a, b] = v.line as Line;
        const to = world(e);
        const by: Point = [to[0] - drag.from[0], to[1] - drag.from[1]];
        const line: Line =
          part === "all"
            ? moved([a, b], part, by)
            : part === "start"
              ? [snapped([a[0] + by[0], a[1] + by[1]]), b]
              : [a, snapped([b[0] + by[0], b[1] + by[1]])];
        setDrag({ ...drag, line });
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
        if (drag === null) return;
        const same = JSON.stringify(drag.line) === JSON.stringify(v.line);
        if (!same) void send(v, drag.line);
        setDrag(null);
      }}
      onPointerCancel={() => {
        setDrag(null);
      }}
      onKeyDown={(e: KeyboardEvent) => {
        const by: Point | undefined = (
          {
            ArrowRight: [step, 0],
            ArrowLeft: [-step, 0],
            ArrowUp: [0, step],
            ArrowDown: [0, -step],
          } as Record<string, Point>
        )[e.key];
        if (by === undefined) return;
        e.preventDefault();
        e.stopPropagation();
        void send(v, moved(v.line as Line, part, by));
      }}
    />
  );

  const inHand = free ? sections.find((v) => v.key === chosen) : undefined;
  return (
    <>
      <svg className="section-lines" aria-hidden="true">
        {sections.map((v) => {
          const [a, b] = lineOf(v);
          return <Cut key={v.key} at={[sp(a), sp(b)]} chosen={v === inHand} />;
        })}
      </svg>
      {sections.map((v) => {
        const [x, y] = sp(lineOf(v)[0]);
        return (
          <PlainButton
            key={v.key}
            className="section-flag"
            data-section={v.key}
            aria-pressed={v === inHand}
            aria-label={`Line of ${v.name}`}
            style={{ left: x, top: y + ARROW * 1.8, pointerEvents: free ? "auto" : "none" }}
            onPointerDown={(e) => {
              e.stopPropagation();
            }}
            onClick={() => {
              shellStore.getState().select(null);
              useViews.getState().choose(v === inHand ? null : v.key);
            }}
            onDoubleClick={() => {
              openView(v);
            }}
            onKeyDown={(e) => {
              if (e.key !== "Delete" || tools === null) return;
              e.preventDefault();
              e.stopPropagation();
              dropView(tools, v.key).catch(say);
            }}
          >
            {v.name}
          </PlainButton>
        );
      })}
      {inHand !== undefined && tools !== null && (
        <>
          {handle(inHand, "start", "Start", sp(lineOf(inHand)[0]))}
          {handle(inHand, "all", "The whole line", middle(sp, lineOf(inHand)))}
          {handle(inHand, "end", "End", sp(lineOf(inHand)[1]))}
          <div
            className="section-tools"
            role="toolbar"
            aria-label={`Tools of ${inHand.name}`}
            style={toolsPlace(sp, lineOf(inHand))}
            // What is typed or pressed here is not for the drawing beneath.
            onPointerDown={(e) => {
              e.stopPropagation();
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
            }}
            onKeyDown={(e) => {
              if (e.key !== "Escape") e.stopPropagation();
            }}
          >
            <Field
              label="Name"
              name="Name of the view"
              value={inHand.name}
              onCommit={(name) => {
                keepView(tools, inHand, { name }).catch(say);
              }}
            />
            <Button
              onClick={() => {
                openView(inHand);
              }}
            >
              Open
            </Button>
            <Button
              onClick={() => {
                const [a, b] = inHand.line as Line;
                void send(inHand, [b, a]);
              }}
            >
              Turn round
            </Button>
            <IconButton
              icon="del"
              label={`Delete ${inHand.name}`}
              onClick={() => {
                dropView(tools, inHand.key).catch(say);
              }}
            />
          </div>
        </>
      )}
    </>
  );
}

const openView = (v: View) => {
  showView(shellStore.getState(), v.kind === "elevation" ? "elevation" : "section", v.key);
};

function middle(sp: (p: Point) => Point, [a, b]: Line): Point {
  const [p, q] = [sp(a), sp(b)];
  return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
}

/** Below the middle of the line, clear of its handle. */
function toolsPlace(sp: (p: Point) => Point, line: Line) {
  const [x, y] = middle(sp, line);
  return { left: x, top: y + ARROW * 2, transform: "translateX(-50%)" };
}
