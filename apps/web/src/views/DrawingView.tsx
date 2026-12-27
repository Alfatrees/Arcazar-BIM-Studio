/**
 * B0.28 R4 to R6, R13: the window of an elevation or a section. The core works out the lines, the
 * areas and every height; this draws them through the plan's flat camera, across to the right and
 * up to the top. Text has a height on the sheet at the drawing scale, so it zooms with the drawing.
 */
import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { LEAST_PX, useSheet } from "../annotations/sheetStore.js";
import {
  drawingScale,
  fitTo,
  panBy,
  toScreen,
  zoomAt,
  type PlanCamera,
} from "../concept-canvas/camera.js";
import { drawnScale } from "../concept-canvas/scaleBus.js";
import { Button } from "../design/controls.js";
import { Empty, Notice } from "../design/parts.js";
import { control } from "../shell/commands.js";
import { showView } from "../shell/frame/views.js";
import { usePlanning } from "../planning/store.js";
import { layerFaint, layerOf } from "../shell/layers.js";
import { fitInsets } from "../shell/insets.js";
import type { DrawnKind } from "../shell/store.js";
import { shellStore, useShell } from "../shell/useShell.js";
import type { ViewDrawing } from "../state/generated/core-api.js";
import { useModelTools, useSnapshot } from "../state/modelContext.js";
import { useDrawn, useLook } from "./look.js";
import { openOf, useViews } from "./store.js";
import "./views.css";

/** The heights of the text on the sheet, metres (design system, section 5, rule 8). */
const TEXT = 0.0025;
const NAME = 0.0035;
const DRAG_PX = 3;
const KEY_PAN = 48;
const WHEEL_STEP = 1.0015;
const MARGIN = 24;
/** The room the names of the levels need at the right, in heights of their text. */
const LEVEL_ROOM = 16;

/** The view of a kind that is on the screen. */
export function useOpenView(kind: DrawnKind) {
  const key = useDrawn()[kind];
  return useViews((s) => openOf(s.list, kind, key));
}

/** The lines and areas in metres; the camera moves the group about them, so a pan or a zoom
 * draws none of them again. */
const Shapes = memo(function Shapes({
  drawing: d,
  selection,
  faint,
}: {
  drawing: ViewDrawing;
  selection: string | null;
  /** Those on a layer shown faint. */
  faint: ReadonlySet<string>;
}) {
  const dim = (of: string) => (faint.has(of) ? " is-faint" : "");
  return (
    <>
      {d.areas
        .filter((a) => a.state !== "hidden")
        .map((a, i) => (
          <rect
            key={i}
            className={`drawn-area is-${a.state}${dim(a.of)}`}
            data-of={a.of}
            data-chosen={a.of === selection}
            x={a.from[0]}
            y={a.from[1]}
            width={a.to[0] - a.from[0]}
            height={a.to[1] - a.from[1]}
          />
        ))}
      {d.rooms.map((r, i) => (
        <rect
          key={i}
          className={`drawn-room${dim(r.of)}`}
          data-of={r.of}
          data-chosen={r.of === selection}
          x={r.from[0]}
          y={r.from[1]}
          width={r.to[0] - r.from[0]}
          height={r.to[1] - r.from[1]}
        />
      ))}
      {d.lines
        .filter((l) => l.state !== "hidden")
        .map((l, i) => (
          <line
            key={i}
            className={`drawn-line is-${l.state}${dim(l.of)}`}
            data-chosen={l.of === selection}
            x1={l.from[0]}
            y1={l.from[1]}
            x2={l.to[0]}
            y2={l.to[1]}
          />
        ))}
      <line className="drawn-ground" x1={d.ground[0]} y1={0} x2={d.ground[1]} y2={0} />
    </>
  );
});

export function DrawingView({ kind }: { kind: DrawnKind }) {
  const tools = useModelTools();
  const snapshot = useSnapshot();
  const revision = snapshot?.revision;
  const view = useOpenView(kind);
  const key = view?.key ?? null;
  const selection = useShell((s) => s.selection);
  const { style, labels, layers } = useLook(kind);
  const spaces = usePlanning((s) => s.spaces);
  const faint = useMemo(() => {
    const on = (snapshot?.objects ?? []).filter((o) => layerFaint(layers, layerOf(o.kind)));
    const rooms = layerFaint(layers, "rooms") ? spaces : [];
    return new Set([...on, ...rooms].map((x) => x.id));
  }, [snapshot, layers, spaces]);
  const sheet = useSheet((s) => s.answer?.project_scale) ?? 100;
  const scale = view?.settings?.scale ?? sheet;
  const [found, setFound] = useState<{ key: string; drawing: ViewDrawing } | null>(null);
  const [error, setError] = useState<{ key: string; words: string } | null>(null);

  useEffect(() => {
    if (tools === null || revision === undefined || key === null) return;
    let live = true;
    tools.query<ViewDrawing>("view.drawing", { key }).then(
      (drawing) => {
        if (!live) return;
        setFound({ key, drawing });
        setError(null);
      },
      (e: unknown) => {
        if (live) setError({ key, words: e instanceof Error ? e.message : String(e) });
      },
    );
    return () => {
      live = false;
    };
  }, [tools, revision, key]);
  // A drawing of another view is never shown under this one's name.
  const drawing = found !== null && found.key === key ? found.drawing : null;

  /** Whether the controls of the foot are for this window: with four, that used last. */
  const list = useViews((s) => s.list);
  const inHand = useShell(
    (s) => s.windows !== "four" || openOf(list, kind, s.drawn[kind])?.key === key,
  );
  const root = useRef<HTMLDivElement>(null);
  const [cam, setCam] = useState<PlanCamera>({ cx: 0, cy: 0, ppm: 20, width: 1, height: 1 });
  /** The view that is fitted, until a person moves it. */
  const fitted = useRef<string | null>(null);
  const seen = useRef<string | null>(null);

  useLayoutEffect(() => {
    const el = root.current;
    if (el === null) return;
    const size = new ResizeObserver(() => {
      const { width, height } = el.getBoundingClientRect();
      if (width > 0 && height > 0) setCam((c) => ({ ...c, width, height }));
    });
    size.observe(el);
    return () => {
      size.disconnect();
    };
  }, []);

  const fitDrawing = useCallback(() => {
    const el = root.current;
    if (el === null || drawing === null) return;
    const text = TEXT * scale;
    const [[minX, minY], [maxX, maxY]] = drawing.extent;
    const b = {
      minX: minX - text * 2,
      maxX: maxX + text * LEVEL_ROOM,
      minY: minY - text * 3,
      maxY: maxY + text * 2,
    };
    setCam((c) => fitTo(c, b, fitInsets(el), MARGIN));
    fitted.current = key;
  }, [drawing, key, scale]);

  // It opens fitted, and stays so while the window changes its size, until a person moves it.
  const { width, height } = cam;
  useEffect(() => {
    if (drawing === null || width <= 1) return;
    if (seen.current !== key || fitted.current === key) fitDrawing();
    seen.current = key;
  }, [drawing, key, width, height, fitDrawing]);

  const fits = useShell((s) => s.fits[kind] ?? 0);
  const lastFit = useRef(fits);
  useEffect(() => {
    if (lastFit.current === fits) return;
    lastFit.current = fits;
    if (inHand) fitDrawing();
  }, [fits, fitDrawing, inHand]);

  const move = (next: (c: PlanCamera) => PlanCamera) => {
    fitted.current = null;
    setCam(next);
  };
  const asked = useShell((s) => s.zooms[kind]);
  const zoomed = useRef(asked?.count);
  useEffect(() => {
    if (asked === undefined || zoomed.current === asked.count) return;
    zoomed.current = asked.count;
    if (!inHand) return;
    fitted.current = null;
    setCam((c) => zoomAt(c, [c.width / 2, c.height / 2], asked.factor));
  }, [asked, inHand]);

  const bus = drawnScale[kind];
  const now = drawing === null ? null : drawingScale(cam);
  useEffect(
    () => () => {
      // The other window of this kind may be the one in hand.
      if (inHand) bus.set(null);
    },
    [bus, inHand],
  );
  useEffect(() => {
    if (inHand) bus.set(now);
  }, [bus, now, inHand]);

  // One finger or the mouse moves the drawing, two fingers also bring it closer.
  const fingers = useRef(new Map<number, [number, number]>());
  const start = useRef<{ at: [number, number]; moved: boolean } | null>(null);
  const at = (e: { clientX: number; clientY: number }): [number, number] => {
    const r = root.current?.getBoundingClientRect();
    return [e.clientX - (r?.left ?? 0), e.clientY - (r?.top ?? 0)];
  };
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.target instanceof Element && e.target.closest("button") !== null) return;
    if (e.button > 1) return;
    root.current?.focus();
    fingers.current.set(e.pointerId, at(e));
    if (fingers.current.size === 1) start.current = { at: at(e), moved: e.button === 1 };
    else if (start.current !== null) start.current.moved = true;
    root.current?.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const was = fingers.current.get(e.pointerId);
    const s = start.current;
    if (was === undefined || s === null) return;
    const p = at(e);
    if (!s.moved && Math.hypot(p[0] - s.at[0], p[1] - s.at[1]) < DRAG_PX) return;
    s.moved = true;
    const other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1];
    fingers.current.set(e.pointerId, p);
    if (other === undefined) {
      move((c) => panBy(c, p[0] - was[0], p[1] - was[1]));
      return;
    }
    const apart = (q: [number, number]) =>
      Math.max(1, Math.hypot(q[0] - other[0], q[1] - other[1]));
    const middle: [number, number] = [(p[0] + other[0]) / 2, (p[1] + other[1]) / 2];
    const by: [number, number] = [(p[0] - was[0]) / 2, (p[1] - was[1]) / 2];
    move((c) => zoomAt(panBy(c, by[0], by[1]), middle, apart(p) / apart(was)));
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!fingers.current.delete(e.pointerId)) return;
    const s = start.current;
    if (fingers.current.size > 0) return;
    start.current = null;
    if (s === null || s.moved || e.type === "pointercancel") return;
    const shell = shellStore.getState();
    const hit = document
      .elementsFromPoint(e.clientX, e.clientY)
      .find((x) => root.current?.contains(x) === true && x.hasAttribute("data-of"));
    const id = hit?.getAttribute("data-of") ?? null;
    if (id === null) {
      shell.select(null);
      return;
    }
    const p = snapshot?.objects.find((o) => o.id === id)?.answer?.parameters as
      { label?: string; name?: string } | undefined;
    const room = drawing?.rooms.find((r) => r.of === id)?.name;
    shell.choose(id, p?.label ?? p?.name ?? room ?? "an element");
  };
  // By hand, for the page must not scroll or zoom with it.
  useEffect(() => {
    const el = root.current;
    if (el === null) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      fitted.current = null;
      setCam((c) => zoomAt(c, [e.clientX - r.left, e.clientY - r.top], WHEEL_STEP ** -e.deltaY));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", wheel);
    };
  }, []);
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.target !== root.current) return;
    const pans: Record<string, [number, number]> = {
      ArrowLeft: [KEY_PAN, 0],
      ArrowRight: [-KEY_PAN, 0],
      ArrowUp: [0, KEY_PAN],
      ArrowDown: [0, -KEY_PAN],
    };
    const by = pans[e.key];
    const factor = { "+": 1.25, "=": 1.25, "-": 0.8 }[e.key];
    if (by !== undefined) move((c) => panBy(c, by[0], by[1]));
    else if (factor !== undefined) move((c) => zoomAt(c, [c.width / 2, c.height / 2], factor));
    else return;
    e.preventDefault();
  };

  const sp = (p: [number, number]) => toScreen(cam, p);
  const px = TEXT * scale * cam.ppm;
  const words = labels && px >= LEAST_PX;
  const [ox, oy] = sp([0, 0]);
  return (
    <div
      ref={root}
      className="drawn"
      data-drawing={key ?? ""}
      data-ready={drawing === null ? undefined : ""}
      data-style={style}
      data-ppm={cam.ppm}
      role="group"
      tabIndex={0}
      aria-label={`${view?.name ?? "No view"}: arrow keys move it, plus and minus bring it closer or further`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
    >
      {drawing !== null && (
        <svg className="drawn-sheet">
          <g
            transform={`matrix(${String(cam.ppm)} 0 0 ${String(-cam.ppm)} ${String(ox)} ${String(oy)})`}
          >
            <Shapes drawing={drawing} selection={selection} faint={faint} />
          </g>
          <Words drawing={drawing} sp={sp} px={px} shown={words} />
        </svg>
      )}
      {view !== undefined && drawing?.areas.length === 0 && (
        <Empty>
          {kind === "section"
            ? "The section line meets no element, and none stands behind it."
            : "No element with a height stands here yet."}
        </Empty>
      )}
      {view === undefined && (
        <Empty>
          {kind === "section" ? (
            <>
              No section yet.{" "}
              <Button
                onClick={() => {
                  shellStore.getState().use(control("view.views.section-line"));
                }}
              >
                Draw a section line
              </Button>
            </>
          ) : (
            "The elevations are being read."
          )}
        </Empty>
      )}
      {/* Not of a view that has gone: its window says already what stands there now. */}
      {error !== null && error.key === key && (
        <Notice role="alert">
          {error.words}{" "}
          <Button
            onClick={() => {
              showView(shellStore.getState(), "plan");
            }}
          >
            Open the plan
          </Button>
        </Notice>
      )}
    </div>
  );
}

/** The levels, the height limit, the plot's ends and the rooms, in words. */
function Words({
  drawing: d,
  sp,
  px,
  shown,
}: {
  drawing: ViewDrawing;
  sp: (p: [number, number]) => [number, number];
  /** The height of the text on the screen. */
  px: number;
  shown: boolean;
}) {
  const left = d.extent[0][0];
  const right = d.extent[1][0];
  // Two levels nearer than their text is high: the upper one keeps its line, without words.
  let last = -Infinity;
  const levels = d.levels.map((l) => {
    const y = sp([0, l.up])[1];
    const free = Math.abs(last - y) >= px * 1.3;
    if (free) last = y;
    return { ...l, y, free };
  });
  const [x0, x1] = [sp([left, 0])[0], sp([right, 0])[0]];
  return (
    <g fontSize={px / 0.72}>
      {levels.map((l, i) => (
        <g key={i} data-level-line={l.name}>
          <line className="drawn-level" x1={x0} y1={l.y} x2={x1 + px * 2} y2={l.y} />
          {shown && l.free && (
            <text className="drawn-text" x={x1 + px * 2.6} y={l.y + px / 2}>
              {l.name} <tspan className="drawn-figure">{l.text}</tspan>
            </text>
          )}
        </g>
      ))}
      {d.limit != null && (
        <g data-height-limit={d.limit.unverified ? "unverified" : "verified"}>
          <line
            className="drawn-limit"
            x1={x0}
            y1={sp([0, d.limit.up])[1]}
            x2={x1 + px * 2}
            y2={sp([0, d.limit.up])[1]}
          />
          {shown && (
            <text className="drawn-text" x={x0} y={sp([0, d.limit.up])[1] - px * 0.6}>
              Height limit {d.limit.text}
              {d.limit.unverified && ", unverified"}
            </text>
          )}
        </g>
      )}
      {d.plot?.map((x, i) => {
        const [sx, sy] = sp([x, 0]);
        return (
          <g key={i} data-plot-end>
            <line className="drawn-plot" x1={sx} y1={sy - px * 2} x2={sx} y2={sy + px * 1.4} />
            {shown && (
              <text
                className="drawn-text"
                x={sx}
                y={sy + px * 2.8}
                textAnchor={i === 0 ? "start" : "end"}
              >
                Plot
              </text>
            )}
          </g>
        );
      })}
      {shown &&
        d.rooms.map((r, i) => {
          const [x, y] = sp([(r.from[0] + r.to[0]) / 2, (r.from[1] + r.to[1]) / 2]);
          const [wide, high] = [
            sp([r.to[0], 0])[0] - sp([r.from[0], 0])[0],
            sp([0, r.from[1]])[1] - sp([0, r.to[1]])[1],
          ];
          const big = px * (NAME / TEXT);
          // A name with no room is left out, never laid over the next one.
          if (r.name.length * big * 0.95 > wide || (big + px) * 2 > high) return null;
          return (
            <g key={i} data-room-cut={r.of} textAnchor="middle">
              <text className="drawn-text is-name" fontSize={big / 0.72} x={x} y={y}>
                {r.name.toUpperCase()}
              </text>
              <text className="drawn-text drawn-figure" x={x} y={y + px * 1.8}>
                {r.text}
              </text>
            </g>
          );
        })}
    </g>
  );
}
