/**
 * B0.12 module F (R17): rooms, grids and conflicts drawn over the plan. Each room is filled with
 * its type's colour from the catalogue; the selected room shows its name and the area the core
 * measured, and the plan's annotations name the others (B0.21); each grid
 * line carries its labelled bubbles; each conflict is a marker at the crossing the core found.
 * Positions come from the core in site metres and are only placed on the screen here.
 *
 * B0.18 R10 and R48: on the block of the level chosen in the Level list, that level's rooms are
 * shown. With the Select tool, a room is picked by clicking it and moved by dragging it (or its
 * name, with the arrow keys); its corners and the middles of its sides are grips. A drag previews
 * here and becomes one `space.reshape` on release; with Snap on, the room lands where the core's
 * `planning.snap_move` puts it, its moved edges snapped as the Room tool's are (B0.18 T22).
 * While that answer is on its way, grips, arrow keys, undo and redo wait (D-130).
 *
 * B0.18 T22, the owner's fault O1: while a block is dragged or turned on the plan (`carry`), its
 * grid and the rooms on its levels are drawn through the block's preview, locked to it.
 *
 * B0.18 R11 and R51: a room's area, and the length of each side of the selected room as the
 * core's `measure` gives it, are shown in the project's units by the one units function.
 */
import { PlainButton } from "../design/parts.js";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, PointerEvent } from "react";
import { useSheet } from "../annotations/sheetStore.js";
import { useSheetChoice } from "../annotations/store.js";
import { planted } from "../panels/PanelBoundary.js";
import type { MeasureAnswer } from "../state/generated/core-api.js";
import { useModelTools } from "../state/modelContext.js";
import { formatQuantity, useUnits } from "../state/units.js";
import { layerFaint, layerShown } from "../shell/layers.js";
import { valuesPlace } from "../shell/store.js";
import { shellStore, useShell } from "../shell/useShell.js";
import {
  DRAG_PX,
  draggedOutline,
  nudge,
  reshapeCommand,
  roomHandles,
  steadied,
  type Point,
  type Vertex,
} from "./rooms.js";
import {
  boxAt,
  clearOfGrips,
  extent,
  labelFit,
  sideLabelAt,
  type Box,
  type LabelParts,
  type Size,
} from "./labels.js";
import { lockOf } from "../views/layers.js";
import { useLook, usePlanShows } from "../views/look.js";
import { useViews } from "../views/store.js";
import { carried, shownRooms, usePlanning, type Carry, type SpaceRow } from "./store.js";
import { placeDragged } from "./tools.js";
import "./planning.css";

/** The middle of a room's extent on the screen, where its name and area are placed. */
function middle(points: Point[]): Point {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
}

interface RoomDrag {
  pointer: number;
  room: string;
  level: string | null;
  handle: string;
  outline: Vertex[];
  start: Point;
  from: Point;
  moved: boolean;
}

const failure = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Whether a dragged room is still being placed; if so, the status bar says to wait. */
function waiting(): boolean {
  const s = shellStore.getState();
  if (s.held === null) return false;
  s.setStatus(`Wait: ${s.held.why}.`);
  return true;
}

/** Selects on a press. The field being typed in is left first, so that what was typed is stored:
 * the choice takes the field off the screen before the press itself would leave it (B0.26). */
function select(id: string) {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  shellStore.getState().select(id);
}

export function PlanningLayer({
  sp,
  ws,
  editable = false,
  step = 0.1,
  carry = null,
}: {
  /** A point of the site to the plan's pixels. */
  sp: (p: Point) => Point;
  /** A point of the plan's pixels to the site. */
  ws?: (p: Point) => Point;
  /** Whether rooms can be picked, moved and reshaped: the Select tool is armed. */
  editable?: boolean;
  /** How far an arrow key moves a grip, metres: the plan's own step. */
  step?: number;
  /** A block being dragged or turned, whose grid and rooms are drawn through its preview. */
  carry?: Carry | null;
}) {
  if (planted("web.planning.view")) throw new Error("A fault planted by a test.");
  const tools = useModelTools();
  const levels = usePlanning((s) => s.levels);
  const spaces = usePlanning((s) => s.spaces);
  const read = usePlanning((s) => s.grids);
  const storedConflicts = usePlanning((s) => s.conflicts);
  const chosen = usePlanning((s) => s.choice.level);
  const selection = useShell((s) => s.selection);
  // The new screen lists rooms and the structural grid as layers (B0.24 R35).
  const units = useUnits();
  const plan = usePlanShows();
  const look = useLook("plan");
  const onNew = useShell((s) => s.newScreen);
  const roomsOn = !onNew || layerShown(look.layers, "rooms");
  const gridOn = !onNew || layerShown(look.layers, "grid");
  const faint = (layer: string) => (layerFaint(look.layers, layer) ? " is-faint" : "");
  // The new screen's bubbles belong to the drawing: the core gives their place and their size
  // for the drawing scale (B0.24 R26).
  const newScreen = useShell((s) => s.newScreen);
  const sheet = useSheet((s) => (newScreen ? s.answer : null));
  const stored = useMemo(
    () =>
      sheet === null
        ? read
        : read.map((g) => ({
            ...g,
            lines: g.lines.map((l) => {
              const at = sheet.bubbles.filter(
                (b) => b.grid === g.id && b.axis === l.axis && b.label === l.label,
              );
              return at.length === 0
                ? l
                : { ...l, bubbles: at.map((b): Point => [b.at[0], b.at[1]]) };
            }),
          })),
    [read, sheet],
  );
  const bubblePx =
    sheet === null ? null : Math.abs(sp([sheet.bubble_radius, 0])[0] - sp([0, 0])[0]);
  // The chosen room keeps its label on the drawing; what stands over it is its grip only.
  const labelled = useSheetChoice((s) => s.shown.names) && look.labels && newScreen;
  const layer = useRef<HTMLDivElement>(null);
  const drag = useRef<RoomDrag | null>(null);
  const [preview, setPreview] = useState<{ room: string; outline: Vertex[] } | null>(null);
  const movingRoom = preview?.room ?? null;
  useEffect(() => {
    useSheet.setState({ moving: movingRoom });
  }, [movingRoom]);
  // A drag's preview stays until the core's answer is read back.
  useEffect(() => {
    setPreview(null);
  }, [spaces]);

  const drawn = useMemo(
    () => carried({ levels, spaces, grids: stored, conflicts: storedConflicts }, carry),
    [levels, spaces, stored, storedConflicts, carry],
  );
  const grids = gridOn ? drawn.grids : [];
  const shown = roomsOn
    ? shownRooms({ levels, spaces: drawn.spaces }, chosen, plan?.rooms ?? null)
    : [];
  // The selected room's sides, each measured by the core, first corner to second and so on.
  const measured = shown.find((s) => s.id === selection);
  const [sides, setSides] = useState<{ room: string; lengths: number[] } | null>(null);
  useEffect(() => {
    setSides(null);
    const outline = measured?.outline;
    if (tools === null || measured === undefined || !outline || outline.length < 2) return;
    let live = true;
    const points = [...outline, ...outline.slice(0, 1)].map(([x, y]) => [x, y]);
    tools
      .call<MeasureAnswer>("measure", { points })
      .then((a) => {
        if (live) setSides({ room: measured.id, lengths: a.lengths });
      })
      .catch((e: unknown) => {
        shellStore.getState().setStatus(failure(e));
      });
    return () => {
      live = false;
    };
  }, [tools, measured]);

  const conflicts = drawn.conflicts.filter((c) => shown.some((r) => r.id === c.space));
  const outlineOf = (s: SpaceRow): Vertex[] | null =>
    preview?.room === s.id ? preview.outline : (s.outline ?? null);
  const rooms = shown.flatMap((s) => {
    const outline = outlineOf(s);
    return outline === null ? [] : [{ ...s, outline, at: outline.map((v) => sp([v[0], v[1]])) }];
  });
  const picked = editable ? rooms.find((r) => r.id === selection) : undefined;
  // Whatever is selected, the block included (D-130, F23): a press inside a room is the room's,
  // and a drag from there moves the room; a grid line takes a press outside rooms (F16). A
  // line's strip lies beneath the rooms, except the selected grid's, which lies over them. A
  // block is dragged from inside it outside its rooms and lines, or by its grip.
  const hits = (g: (typeof grids)[number]) =>
    g.lines.map((l) => {
      const [x1, y1] = sp(l.start);
      const [x2, y2] = sp(l.end);
      return (
        <line
          key={`${l.axis}-${l.label}`}
          className="planning-grid-hit"
          data-grid-hit={g.id}
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          onPointerDown={(e) => {
            pickGrid(e, g.id);
          }}
        />
      );
    });

  const local = (e: { clientX: number; clientY: number }): Point => {
    const r = layer.current?.getBoundingClientRect();
    return [e.clientX - (r?.left ?? 0), e.clientY - (r?.top ?? 0)];
  };
  const reshape = (room: string, outline: Vertex[]) => {
    if (tools === null) return;
    setPreview({ room, outline });
    tools.apply(reshapeCommand(room, outline)).catch((e: unknown) => {
      setPreview(null);
      shellStore.getState().setStatus(failure(e));
    });
  };
  // B0.18 T22, fault F16: with Select, a grid is picked by a click on one of its bubbles, or on
  // one of its lines where a room could be picked or while a grid is selected.
  const pickGrid = (e: PointerEvent, id: string) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    select(id);
    shellStore
      .getState()
      .setStatus(`Selected the grid: it shows in ${valuesPlace(shellStore.getState())}.`);
  };
  const pick = (r: { id: string; name: string }) => {
    if (selection === r.id) return;
    select(r.id);
    shellStore
      .getState()
      .setStatus(
        `Selected ${r.name}: drag it, a corner or a side; arrow keys on a grip; rename it in ${valuesPlace(shellStore.getState())}.`,
      );
  };
  const press = (
    e: PointerEvent,
    r: { id: string; name: string; outline: Vertex[]; level?: string | null },
    handle: string,
  ) => {
    if (e.button !== 0 || ws === undefined) return;
    e.stopPropagation();
    if (waiting()) return;
    pick(r);
    // One on a locked layer is not picked up; the choice says that it is locked.
    if (onNew && lockOf(useViews.getState().layers.locked, "rooms") !== undefined) return;
    const at = local(e);
    drag.current = {
      pointer: e.pointerId,
      room: r.id,
      level: r.level ?? null,
      handle,
      outline: r.outline,
      start: at,
      from: ws(at),
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const travel = (d: RoomDrag, e: PointerEvent): Vertex[] | null => {
    const at = local(e);
    const px: Point = [at[0] - d.start[0], at[1] - d.start[1]];
    if (!d.moved && Math.hypot(...px) < DRAG_PX) return null;
    d.moved = true;
    if (ws === undefined) return null;
    const to = ws(at);
    const by = steadied(d.outline, d.handle, [to[0] - d.from[0], to[1] - d.from[1]], px);
    return by[0] === 0 && by[1] === 0 ? d.outline : draggedOutline(d.outline, d.handle, by);
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (d === null || d.pointer !== e.pointerId) return;
    e.stopPropagation();
    const outline = travel(d, e);
    if (outline !== null) setPreview({ room: d.room, outline });
  };
  const release = (e: PointerEvent) => {
    const d = drag.current;
    if (d === null || d.pointer !== e.pointerId) return;
    e.stopPropagation();
    drag.current = null;
    const outline = d.moved ? travel(d, e) : null;
    if (outline === null) return;
    if (outline === d.outline) {
      // Dropped where it was: nothing changed.
      setPreview(null);
      return;
    }
    if (tools === null || d.level === null || !shellStore.getState().snap) {
      reshape(d.room, outline);
      return;
    }
    setPreview({ room: d.room, outline });
    // Until the core answers, nothing else may change the model or the history before it; when
    // it cannot say where the room snaps, or takes too long, the room lands as dropped.
    void placeDragged(
      shellStore,
      tools,
      { room: d.room, level: d.level, outline, handle: d.handle },
      (placed) => {
        reshape(d.room, placed);
      },
    );
  };
  const cancel = () => {
    drag.current = null;
    setPreview(null);
  };
  const key = (e: KeyboardEvent, r: { id: string; outline: Vertex[] }, handle: string) => {
    const by = nudge(e.key, step);
    if (by === null) return;
    e.preventDefault();
    e.stopPropagation();
    if (waiting()) return;
    reshape(r.id, draggedOutline(r.outline, handle, by));
  };
  const grip = { onPointerMove: move, onPointerUp: release, onPointerCancel: cancel };

  // B0.18 T22, fault F9: the parts of each room's label and each side length's size as drawn,
  // and a grip's size, so that what does not fit is left out (hidden, still measured) rather
  // than drawn over another label.
  const [sizes, setSizes] = useState<{
    gap: number;
    of: Record<string, Size>;
    parts: Record<string, LabelParts>;
  }>({ gap: 0, of: {}, parts: {} });
  useLayoutEffect(() => {
    const el = layer.current;
    if (el === null) return;
    const size = (e: Element | null | undefined): Size =>
      e instanceof HTMLElement ? [e.offsetWidth, e.offsetHeight] : [0, 0];
    const of: Record<string, Size> = {};
    el.querySelectorAll<HTMLElement>("[data-room-side]").forEach((l) => {
      of[l.dataset.roomSide ?? ""] = size(l);
    });
    const parts: Record<string, LabelParts> = {};
    el.querySelectorAll<HTMLElement>("[data-space-label]").forEach((l) => {
      const css = getComputedStyle(l);
      const pad = (a: string, b: string) => parseFloat(a) + parseFloat(b);
      parts[l.dataset.spaceLabel ?? ""] = {
        pad: [pad(css.paddingLeft, css.paddingRight), pad(css.paddingTop, css.paddingBottom)],
        name: size(l.children[0]),
        area: size(l.children[1]),
      };
    });
    const gap = parseFloat(getComputedStyle(el).getPropertyValue("--handle-size")) || 0;
    const now = { gap, of, parts };
    setSizes((was) => (JSON.stringify(was) === JSON.stringify(now) ? was : now));
  });
  /** What a room's label shows, and its size then (the selected room's, a grip, always shows). */
  const fitOf = (r: { id: string; at: Point[] }, grip: boolean) => {
    const parts = sizes.parts[r.id];
    return parts === undefined
      ? { fit: grip ? ("full" as const) : ("none" as const), size: [0, 0] as Size }
      : labelFit(extent(r.at), middle(r.at), parts, grip);
  };
  /** Where a room's label stands: in the middle, or for the selected room clear of its grips,
   * each a square of a grip's size (F24). */
  const labelAt = (r: { id: string; at: Point[]; outline: Vertex[] }): Point => {
    if (picked?.id !== r.id) return middle(r.at);
    const grips = roomHandles(r.outline).map((h) => boxAt(sp(h.at), [sizes.gap, sizes.gap]));
    return clearOfGrips(middle(r.at), fitOf(r, true).size, grips, extent(r.at), sizes.gap);
  };

  return (
    <div ref={layer} className="planning-layer">
      <svg aria-hidden="true">
        {editable && grids.filter((g) => g.id !== selection).map(hits)}
        {roomsOn &&
          drawn.spaces
            .filter((r) => plan?.rooms_below.includes(r.id) === true && r.outline != null)
            .map((r) => (
              <polygon
                key={r.id}
                className="planning-below"
                data-space-below={r.id}
                points={(r.outline ?? []).map(([x, y]) => sp([x, y]).join(",")).join(" ")}
              />
            ))}
        {rooms.map((r) => (
          <polygon
            key={r.id}
            className={`planning-room${faint("rooms")}${editable ? " is-editable" : ""}${
              picked?.id === r.id ? " is-selected" : ""
            }`}
            data-space={r.id}
            fill={r.colour ?? undefined}
            points={r.at.map((p) => p.join(",")).join(" ")}
            {...(editable
              ? {
                  onPointerDown: (e: PointerEvent<SVGPolygonElement>) => {
                    press(e, r, "move");
                  },
                  ...grip,
                }
              : {})}
          />
        ))}
        {grids.map((g) => (
          <g
            key={g.id}
            data-grid={g.id}
            className={`${selection === g.id ? "is-selected" : ""}${faint("grid")}`}
          >
            {g.lines.map((l) => {
              const [x1, y1] = sp(l.start);
              const [x2, y2] = sp(l.end);
              return (
                <g key={`${l.axis}-${l.label}`} data-grid-line={l.label}>
                  <line className="planning-grid-line" x1={x1} y1={y1} x2={x2} y2={y2} />
                  {l.bubbles.map((b, i) => {
                    const [cx, cy] = sp(b);
                    return (
                      <g
                        key={i}
                        data-grid-bubble
                        className={`planning-bubble${editable ? " is-editable" : ""}`}
                        {...(bubblePx === null
                          ? {}
                          : {
                              style: {
                                "--grid-bubble": `${String(bubblePx)}px`,
                                "--bubble-text": `${String(bubblePx)}px`,
                              } as CSSProperties,
                            })}
                        {...(editable
                          ? {
                              onPointerDown: (e: PointerEvent<SVGGElement>) => {
                                pickGrid(e, g.id);
                              },
                            }
                          : {})}
                      >
                        <circle cx={cx} cy={cy} />
                        <text x={cx} y={cy}>
                          {l.label}
                        </text>
                      </g>
                    );
                  })}
                </g>
              );
            })}
            {editable && selection === g.id && hits(g)}
          </g>
        ))}
      </svg>
      {rooms.flatMap((r) => {
        if (r.id !== selection) return [];
        const [x, y] = labelAt(r);
        const { fit, size } = fitOf(r, picked?.id === r.id);
        // Stood above the room (F24), the label covers what lies there: it takes no pointer, so
        // a click there reaches the plan; it stays the room's grip for the keyboard.
        const outside = y + size[1] / 2 <= extent(r.at).top;
        const words = (
          <>
            <span className={fit === "area" ? "is-off" : undefined}>{r.name}</span>
            {units !== null && (
              <span className={fit === "name" ? "is-off" : undefined}>
                {formatQuantity(r.area, "area", units)}
              </span>
            )}
          </>
        );
        return picked?.id === r.id ? (
          <PlainButton
            key={r.id}
            className={`planning-label is-grip${outside ? " is-outside" : ""}${labelled ? " is-quiet" : ""}`}
            data-space-label={r.id}
            aria-label={`Move ${r.name}: drag, or arrow keys`}
            style={{ left: x, top: y }}
            onPointerDown={(e) => {
              press(e, r, "move");
            }}
            onKeyDown={(e) => {
              key(e, r, "move");
            }}
            {...grip}
          >
            {words}
          </PlainButton>
        ) : (
          <span
            key={r.id}
            className={`planning-label${fit === "none" ? " is-hidden" : ""}`}
            data-space-label={r.id}
            style={{ left: x, top: y }}
          >
            {words}
          </span>
        );
      })}
      {units !== null &&
        rooms
          .filter((r) => r.id === sides?.room && preview?.room !== r.id)
          .flatMap((r) => {
            // Each length stands clear of the name and of the lengths placed before it.
            const name = fitOf(r, true).size;
            const taken: Box[] = [boxAt(labelAt(r), name)];
            return r.at.map((a, i) => {
              const b = r.at[(i + 1) % r.at.length] ?? a;
              const length = sides?.lengths[i];
              const size = sizes.of[`${r.id}:${String(i)}`];
              const at =
                size === undefined
                  ? null
                  : sideLabelAt(a, b, middle(r.at), size, sizes.gap, extent(r.at), taken);
              if (at !== null && size !== undefined) taken.push(boxAt(at, size));
              const [left, top] = at ?? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
              return length === undefined ? null : (
                <span
                  key={`${r.id}:${String(i)}`}
                  className={`planning-side${at === null ? " is-hidden" : ""}`}
                  data-room-side={`${r.id}:${String(i)}`}
                  style={{ left, top }}
                >
                  {formatQuantity(length, "length", units)}
                </span>
              );
            });
          })}
      {picked !== undefined &&
        roomHandles(picked.outline).map((h) => {
          const [x, y] = sp(h.at);
          const n = Number(h.id.replace(/\D/g, "")) + 1;
          return (
            <PlainButton
              key={h.id}
              className={`plan-handle planning-grip ${h.kind === "corner" ? "is-vertex" : "is-edge"}`}
              data-room-handle={h.id}
              aria-label={
                h.kind === "corner"
                  ? `Move corner ${String(n)} of ${picked.name}: drag, or arrow keys`
                  : `Move side ${String(n)} of ${picked.name}: drag, or arrow keys`
              }
              style={{ left: x, top: y }}
              onPointerDown={(e) => {
                press(e, picked, h.id);
              }}
              onKeyDown={(e) => {
                key(e, picked, h.id);
              }}
              {...grip}
            />
          );
        })}
      <svg aria-hidden="true">
        {conflicts.map((c, i) => {
          const [x, y] = sp(c.point);
          return (
            <g key={i} data-conflict className={`planning-conflict is-${c.severity}`}>
              <circle cx={x} cy={y} />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
