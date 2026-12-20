/**
 * B0.5 T17 and T18: the plan window. The map lies beneath when the site has a pin; over it the
 * model is drawn by Three.js with a flat camera, north up, and the selection, handles, labels,
 * the north arrow and the 3D camera's marker are drawn over that.
 *
 * Pan, zoom, fit, snap, select and measure; the sketch tools add, move, stretch, turn and
 * reshape. A drag previews as a screen-only transform and becomes ONE command on release; the
 * worker is not called while the pointer moves (V10, V11). Every number shown is the core's,
 * formatted by the shared function.
 */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type {
  CSSProperties,
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
  WheelEvent as ReactWheelEvent,
} from "react";
import { Field } from "../design/controls.js";
import { usePin, useSite } from "../plot-entry/site.js";
import { SiteMap } from "../plot-entry/SiteMap.js";
import { NoGraphics } from "../viewport3d/NoGraphics.js";
import type {
  ApplyAnswer,
  Entry,
  MeasureAnswer,
  Place,
  Quantity,
  RawCommand,
} from "../state/generated/core-api.js";
import { useModelTools, useSnapshot } from "../state/modelContext.js";
import { formatQuantity, parseQuantity, useUnits } from "../state/units.js";
import type { DrawnObject } from "../state/modelView.js";
import { CoreRefusal } from "../state/worker/client.js";
import { control } from "../shell/commands.js";
import { panelInsets, type Insets } from "../shell/insets.js";
import { layerOf, layerShown } from "../shell/layers.js";
import { RulesLayer } from "../rules/RulesLayer.js";
import { READY } from "../shell/store.js";
import { shellStore, useShell } from "../shell/useShell.js";
import { cameraBus } from "../viewport3d/cameraBus.js";
import { eye } from "../viewport3d/orbit.js";
import {
  drawingScale,
  centreOn,
  fitTo,
  panBy,
  toScreen,
  toWorld,
  zoomAt,
  type Bounds,
  type PlanCamera,
} from "./camera.js";
import { scaleBus } from "./scaleBus.js";
import {
  applyAffine,
  dragResult,
  handlesOf,
  shapeOf,
  type Affine,
  type GestureResult,
  type Handle,
  type Shape,
} from "./gestures.js";
import { PlanScene } from "./planScene.js";
import { PanelBoundary } from "../panels/PanelBoundary.js";
import { PlanningData } from "../planning/PlanningData.js";
import { PlanningLayer } from "../planning/PlanningLayer.js";
import { PlanningOptions } from "../planning/PlanningOptions.js";
import { usePlanning, type Carry } from "../planning/store.js";
import {
  gridCommand,
  missing,
  outlineRoomCommand,
  planningToolOf,
  promoteRoom,
  roomCommand,
} from "../planning/tools.js";
import { isOff } from "../shell/switches.js";
import { gridStep, snapPoint, type Point, type SnapTargets } from "./snap.js";
import {
  addBox,
  addBubble,
  addFree,
  EMPTY_FREE,
  freeClick,
  keepsCorner,
  lastSequence,
  newId,
  promote,
  remove,
  toolOf,
  type FreeDrawing,
  type Tool,
} from "./tools.js";
import { addHook } from "../state/pageLink.js";
import "./plan.css";

/** Pixels a press must travel before it is a drag rather than a click. */
const DRAG_PX = 3;

/** How many history entries one reading asks for: the core's most (`HISTORY_LIMIT`). */
const HISTORY_PAGE = 1000;

/** The Room tool's pending room: its first corner, or the corners of an outline so far. */
type Corner = { start: Point | null; drawing: FreeDrawing };
/** Margin round a fitted drawing, px. */
const FIT_MARGIN = 24;
/** How far an arrow key pans, px. */
const KEY_PAN = 48;
const WHEEL_STEP = 1.0015;
const EDIT_TOOLS: Tool[] = ["select", "move", "rotate", "stretch", "corner"];

type Drag =
  | { kind: "pan"; id: number; last: Point; start: Point; moved: boolean }
  | {
      kind: "shape";
      id: number;
      object: string;
      shape: Shape;
      handle: string;
      start: Point;
      from: Point;
      moved: boolean;
      result: GestureResult | null;
    };

interface Preview {
  object: string;
  affine: Affine;
  outline?: Point[];
}

const message = (e: unknown) =>
  e instanceof CoreRefusal || e instanceof Error ? e.message : String(e);

const labelOf = (o: DrawnObject | undefined): string => {
  const p = o?.answer?.parameters as { label?: string; name?: string } | undefined;
  return p?.label ?? p?.name ?? "object";
};

/** Where an object's label sits: the box's or bubble's centre, the middle of a free outline. */
function labelAt(shape: Shape): Point {
  if (shape.type !== "free") return shape.centre;
  const xs = shape.outline.map((v) => v[0]);
  const ys = shape.outline.map((v) => v[1]);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
}

/** The corners of a shape's outline as drawn on screen, for the selection and the preview. */
function outlineOf(shape: Shape, ppm: number): Point[] {
  if (shape.type === "free") return shape.outline.map((v): Point => [v[0], v[1]]);
  if (shape.type === "bubble") return [];
  const h = handlesOf(shape, ppm);
  return ["corner++", "corner-+", "corner--", "corner+-"].map(
    (id) => h.find((x) => x.id === id)?.at ?? [0, 0],
  );
}

/** Where to snap: the plot's corners and sides, and the other shapes' corners and sides. */
function targetsOf(
  objects: DrawnObject[],
  plot: Point[] | null,
  except: string | null,
  ppm: number,
) {
  const t: SnapTargets = { vertices: [], edges: [] };
  const ring = (points: Point[]) => {
    points.forEach((p, i) => {
      t.vertices.push(p);
      t.edges.push([p, points[(i + 1) % points.length] ?? p]);
    });
  };
  if (plot !== null) ring(plot);
  for (const o of objects) {
    if (o.id === except || o.answer === undefined) continue;
    const s = shapeOf(o.answer.parameters);
    if (s !== null && s.type !== "bubble") ring(outlineOf(s, ppm));
  }
  return t;
}

export function PlanView() {
  const snapshot = useSnapshot();
  const tools = useModelTools();
  const site = useSite();
  const pin = usePin();
  const map = site.map;
  const activeTool = useShell((s) => s.activeTool);
  const selection = useShell((s) => s.selection);
  const snapOn = useShell((s) => s.snap);
  const layers = useShell((s) => s.layers);
  const historyMoves = useShell((s) => s.historyMoves);
  const fitCount = useShell((s) => s.fits.plan);
  const style = useShell((s) => s.styles.plan);
  const theme = useShell((s) => s.theme);
  const tool = toolOf(activeTool);
  // B0.12 module F: the Room, Promote to Room and Grid tools, unless switched off.
  const planningOff = isOff("web.planning");
  const rulesOff = isOff("web.rules");
  const planning = planningOff ? null : planningToolOf(activeTool);
  const [roomStart, setRoomStart] = useState<Point | null>(null);
  const focus = usePlanning((p) => p.focus);
  const roomShape = usePlanning((p) => p.choice.shape);
  // B0.18 T22, fault F9 (D-130): a block's area label is left out where it would overlap a
  // room's label drawn on the plan; its area stays in Properties and the figures. Measured on
  // the screen after each drawing of the plan, and again whenever the room labels change: the
  // planning layer draws, moves and leaves out its labels on its own, without the plan.
  const [covered, setCovered] = useState<string[]>([]);
  const measureCovered = useCallback(() => {
    const el = root.current;
    if (el === null) return;
    const rooms = [...el.querySelectorAll<HTMLElement>("[data-space-label]")]
      .filter((r) => getComputedStyle(r).visibility !== "hidden")
      .map((r) => r.getBoundingClientRect());
    const now = [...el.querySelectorAll<HTMLElement>(".plan-labels [data-label-for]")]
      .filter((b) => {
        const a = b.getBoundingClientRect();
        return rooms.some(
          (r) => a.left < r.right && r.left < a.right && a.top < r.bottom && r.top < a.bottom,
        );
      })
      .map((b) => b.dataset.labelFor ?? "");
    setCovered((was) => (was.join() === now.join() ? was : now));
  }, []);
  useLayoutEffect(measureCovered);
  useEffect(() => {
    const el = root.current;
    if (el === null) return;
    const watch = new MutationObserver(measureCovered);
    watch.observe(el, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["class", "style"],
    });
    return () => {
      watch.disconnect();
    };
  }, [measureCovered]);
  const s = shellStore.getState;
  /** The plan's last refusal, as the status bar shows it: the next change that succeeds puts
   * the status bar back to Ready while it still shows those words (B0.18 R38). */
  const refused = useRef<string | null>(null);
  const refuse = useCallback(
    (words: string) => {
      refused.current = words;
      s().setStatus(words);
    },
    [s],
  );

  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<PlanScene | null>(null);
  const cam = useRef<PlanCamera>({ cx: 15, cy: 20, ppm: 12, width: 1, height: 1 });
  const [, setTick] = useState(0);
  const [preview, setPreview] = useState<Preview | null>(null);
  // B0.6 module J: the dragged block for the live rule check, the same object while the preview
  // is the same, so the check is asked again only when the drag moves.
  const moving = useMemo(
    () =>
      preview !== null && preview.outline === undefined
        ? { object: preview.object, affine: preview.affine }
        : null,
    [preview],
  );
  const pending = useRef<string | null>(null);
  // B0.18 T22, the owner's fault O1 (review M1 of PR 133): while a block's body is dragged or
  // turned, its grid and rooms are drawn through the same preview. Kept after release until the
  // planning view has read the moved grid and rooms back, so they do not jump back meanwhile; it
  // applies only to the rows read before the drag, so the moved rows are never moved twice. It is
  // let go once those rows change, or at the next change of the model after the move has landed
  // (when the planning view could not read them back).
  const [held, setHeld] = useState<{ carry: Carry; rows: unknown[] } | null>(null);
  const plannedRows = [
    usePlanning((st) => st.grids),
    usePlanning((st) => st.spaces),
    usePlanning((st) => st.conflicts),
  ];
  const sameRows = held !== null && held.rows.every((r, i) => r === plannedRows[i]);
  const carry = sameRows ? held.carry : null;
  const setCarry = (c: Carry | null) => {
    landed.current = null;
    if (c === null) {
      setHeld(null);
      return;
    }
    const st = usePlanning.getState();
    setHeld({ carry: c, rows: [st.grids, st.spaces, st.conflicts] });
  };
  const landed = useRef<string | null>(null);
  useEffect(() => {
    if (held !== null && !sameRows) setHeld(null);
  }, [held, sameRows]);
  const drag = useRef<Drag | null>(null);
  const [drawing, setDrawing] = useState<FreeDrawing>(EMPTY_FREE);
  const [hover, setHover] = useState<Point | null>(null);
  const [measure, setMeasure] = useState<{ points: Point[]; total?: number }>({ points: [] });
  const [options, setOptions] = useState({ width: 10, depth: 10, floorHeight: 3, area: 50 });
  /** The options as last read: a value typed and entered just before placing is the one used. */
  const optionsNow = useRef(options);
  /** The project's units: the tool options and the labels are shown and read in them (B0.18
   * R15, R51), by the one units function. */
  const units = useUnits();
  /** A typed tool option, read by the core in the project's units as the field shows it (B0.5
   * review, B0.18 R15); a value that is not more than nought is refused in words. */
  const readOption = (
    text: string,
    quantity: Quantity,
    name: string,
    next: (current: typeof options, value: number) => typeof options,
  ) => {
    if (units === null) return;
    let value: number;
    try {
      value = parseQuantity(text, quantity, units);
    } catch (e) {
      refuse(`${name}: ${e instanceof Error ? e.message : String(e)}`);
      return;
    }
    if (value > 0) {
      optionsNow.current = next(optionsNow.current, value);
      setOptions(optionsNow.current);
    } else refuse(`${name}: type a value more than nought.`);
  };
  const east = useRef<{ origin: Place; east: Place } | null>(null);
  const [follow, setFollow] = useState(false);
  const fitted = useRef(false);
  const camera3d = useSyncExternalStore(cameraBus.subscribe, cameraBus.get);

  const ready = snapshot !== null;
  const objects = useMemo(() => snapshot?.objects ?? [], [snapshot]);
  const shown = useCallback((kind: string) => layerShown(layers, layerOf(kind)), [layers]);
  const mapShown = layerShown(layers, "map");
  const passive = tool === null && planning === null;
  const following = follow && pin !== null && map !== null;
  const ppm = cam.current.ppm;
  const step = snapOn ? gridStep(ppm) : null;

  const setCamera = useCallback((c: PlanCamera) => {
    cam.current = c;
    scene.current?.setCamera(c);
    scaleBus.set(drawingScale(c));
    setTick((t) => t + 1);
  }, []);

  const [noGraphics, setNoGraphics] = useState(false);
  // The Three.js scene, made once.
  useEffect(() => {
    if (canvas.current === null) return;
    let sc: PlanScene;
    try {
      sc = new PlanScene(canvas.current);
    } catch {
      // No 3D graphics in this browser: the window says so (B0.5 T26).
      setNoGraphics(true);
      return;
    }
    scene.current = sc;
    return () => {
      sc.dispose();
      scene.current = null;
      scaleBus.set(null);
    };
  }, []);

  // While the plan follows the map, the camera is read again from the map (B0.18 T22, fault F1).
  const readMap = useRef<(() => void) | null>(null);

  // The window's size. Following the map, the camera is read from it again at the new size:
  // the map may have answered its own resize while the camera still had the old width, and
  // the plan would then be drawn off the map by half the change in width.
  useEffect(() => {
    const el = root.current;
    if (el === null) return;
    const observe = new ResizeObserver(() => {
      const { width, height } = el.getBoundingClientRect();
      if (width === 0 || height === 0) return;
      scene.current?.setSize(width, height);
      setCamera({ ...cam.current, width, height });
      readMap.current?.();
    });
    observe.observe(el);
    return () => {
      observe.disconnect();
    };
  }, [setCamera]);

  // The model, after each change; and in the theme's colours.
  useEffect(() => {
    if (snapshot === null) return;
    scene.current?.setModel(snapshot, style === "wireframe");
    if (pending.current !== null && pending.current !== snapshot.hash) {
      pending.current = null;
      landed.current = snapshot.hash;
      setPreview(null);
      scene.current?.setPreview(null, null);
    } else if (landed.current !== null && landed.current !== snapshot.hash) {
      landed.current = null;
      setHeld(null);
    }
  }, [snapshot, style, theme]);

  useEffect(() => {
    scene.current?.setShown((_id, kind) => shown(kind));
  }, [shown]);

  // With a pin, the plan follows the map: the pin is the grid's origin, and the map's scale is
  // read from where the core places a point 100 m east of it.
  useEffect(() => {
    east.current = null;
    setFollow(false);
    if (pin === null || map === null) return;
    let live = true;
    void site.core
      .toGeo({
        pin,
        points: [
          [0, 0],
          [100, 0],
        ],
      })
      .then((a) => {
        const [origin, far] = a.places;
        if (!live || origin === undefined || far === undefined) return;
        east.current = { origin, east: far };
        setFollow(true);
      });
    return () => {
      live = false;
    };
  }, [pin, map, site.core]);

  useEffect(() => {
    if (!following) return;
    const read = () => {
      const e = east.current;
      if (e === null) return;
      const p0 = map.project(e.origin);
      const p1 = map.project(e.east);
      const k = (p1.x - p0.x) / 100;
      if (!(k > 0)) return;
      const c = cam.current;
      setCamera({ ...c, ppm: k, cx: (c.width / 2 - p0.x) / k, cy: (p0.y - c.height / 2) / k });
    };
    read();
    readMap.current = read;
    const off = map.onMove(read);
    return () => {
      readMap.current = null;
      off();
    };
  }, [following, map, setCamera]);

  const pan = useCallback(
    (dx: number, dy: number) => {
      if (following) map.panBy(dx, dy);
      else setCamera(panBy(cam.current, dx, dy));
    },
    [following, map, setCamera],
  );
  const zoom = useCallback(
    (at: Point, factor: number) => {
      if (following) map.zoomAround({ x: at[0], y: at[1] }, factor);
      else setCamera(zoomAt(cam.current, at, factor));
    },
    [following, map, setCamera],
  );

  const bounds = useCallback((): Bounds | null => {
    if (snapshot === null) return null;
    const plot = snapshot.objects.find((o) => o.kind === "plot");
    const ranges = plot === undefined ? snapshot.objects : [plot];
    const b = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
    for (const o of ranges) {
      const [v0, vn] = o.vertices;
      for (let i = v0; i < v0 + vn; i++) {
        const x = snapshot.positions[i * 3] ?? 0;
        const y = snapshot.positions[i * 3 + 1] ?? 0;
        b.minX = Math.min(b.minX, x);
        b.minY = Math.min(b.minY, y);
        b.maxX = Math.max(b.maxX, x);
        b.maxY = Math.max(b.maxY, y);
      }
    }
    return Number.isFinite(b.minX) ? b : null;
  }, [snapshot]);

  const fitView = useCallback(() => {
    const b = bounds();
    const el = root.current;
    if (b === null || el === null) return;
    const target = fitTo(cam.current, b, panelInsets(el), FIT_MARGIN);
    if (!following) {
      setCamera(target);
      return;
    }
    const c = cam.current;
    map.zoomAround({ x: c.width / 2, y: c.height / 2 }, target.ppm / c.ppm);
    const [px, py] = toScreen(cam.current, [target.cx, target.cy]);
    map.panBy(c.width / 2 - px, c.height / 2 - py);
  }, [bounds, following, map, setCamera]);

  // The plot opens fitted, when there is no map to follow. A project that opens with objects
  // and no plot opens fitted to its objects, clear of the panels (B0.18 R50, note N1).
  const opened = useRef(false);
  useEffect(() => {
    if (fitted.current || following || cam.current.width <= 1 || snapshot === null) return;
    const opening = !opened.current;
    opened.current = true;
    const plot = snapshot.objects.some((o) => o.kind === "plot");
    if (plot || (opening && bounds() !== null)) {
      fitted.current = true;
      fitView();
    }
  }, [snapshot, following, fitView, bounds]);

  const fits = useRef(fitCount);
  useEffect(() => {
    if (fits.current === fitCount) return;
    fits.current = fitCount;
    fitView();
  }, [fitCount, fitView]);

  // The test hooks (D-045): where a point of the grid is on the page, and the camera.
  useEffect(
    () =>
      addHook("plan", {
        toScreen: (x, y) => {
          const r = root.current?.getBoundingClientRect();
          const [sx, sy] = toScreen(cam.current, [x, y]);
          return { x: (r?.left ?? 0) + sx, y: (r?.top ?? 0) + sy };
        },
        camera: () => ({ cx: cam.current.cx, cy: cam.current.cy, ppm: cam.current.ppm }),
        drawingBytes: () => scene.current?.drawingBytes() ?? 0,
      }),
    [],
  );

  const selected = objects.find((o) => o.id === selection);
  const selectedShape = selected?.answer === undefined ? null : shapeOf(selected.answer.parameters);
  const plotOutline: Point[] | null =
    site.info?.plot?.outline.map((v): Point => [v[0], v[1]]) ?? null;

  const run = useCallback(
    (command: RawCommand, after?: (answer: ApplyAnswer) => void) => {
      if (tools === null) return Promise.resolve(false);
      return tools
        .apply(command)
        .then((answer) => {
          if (refused.current !== null && s().status === refused.current) s().setStatus(READY);
          refused.current = null;
          after?.(answer as ApplyAnswer);
          return true;
        })
        .catch((e: unknown) => {
          pending.current = null;
          setPreview(null);
          setCarry(null);
          scene.current?.setPreview(null, null);
          refuse(message(e));
          return false;
        });
    },
    [tools, s, refuse],
  );

  const choose = useCallback(
    (id: string | null) => {
      s().select(id);
      if (id !== null) {
        const o = objects.find((x) => x.id === id);
        s().setStatus(`Selected ${labelOf(o)}: drag it or its handles, or type in Properties.`);
      }
    },
    [objects, s],
  );

  // Delete and Promote act on the selection at once when it is chosen; else on the next pick.
  useEffect(() => {
    if ((tool !== "delete" && tool !== "promote") || selection === null) return;
    const id = selection;
    s().use(control("concept.edit.select"));
    if (tool === "delete")
      void run(remove(id), () => {
        s().select(null);
      });
    else
      void run(promote(id), () => {
        choose(id);
      });
  }, [tool, selection, run, choose, s]);

  // Leaving a tool, or changing the Room tool's shape, drops what it was drawing.
  useEffect(() => {
    setDrawing(EMPTY_FREE);
    setMeasure({ points: [] });
    setRoomStart(null);
    ownRoom.current = null;
    deferred.current = null;
  }, [tool, activeTool, roomShape]);

  // A change of the model (an Undo, a Redo) drops the Room tool's pending room: its first corner,
  // or the corners of an outline, so the next click starts a new room (B0.18 T22, fault F15).
  // The landing of the room this tool has just placed is not such a change: the plan's model
  // follows the core after the command's answer, and a first corner clicked meanwhile is kept.
  // Which it is, the core's history says: the corner is kept only while that room's entry is
  // the last one (`keepsCorner`); an Undo, a Redo or any other change after it drops the corner.
  // `ownRoom`: the room this tool sent, "sending" while it is on its way, then its history entry;
  // `mark`: the last entry of the core's history when it was sent; `seen`: an entry known to
  // exist, where that reading starts.
  const ownRoom = useRef<number | "sending" | null>(null);
  const mark = useRef<number | null>(null);
  const seen = useRef(1);
  const deferred = useRef<Corner | null>(null);
  const pendingCorner = useRef<Corner>({ start: roomStart, drawing });
  pendingCorner.current = { start: roomStart, drawing };
  const planningNow = useRef(planning);
  planningNow.current = planning;
  /** Drops the pending corner; given `was`, only if it is still the one pending. */
  const dropCorner = useCallback((was?: Corner) => {
    setRoomStart((now) => (was === undefined || now === was.start ? null : now));
    if (planningNow.current === "room")
      setDrawing((now) => (was === undefined || now === was.drawing ? EMPTY_FREE : now));
  }, []);
  /** Asks the core's history whether the corner `was` outlives the change just drawn. */
  const checkCorner = useCallback(
    (own: number, was: Corner) => {
      const forget = () => {
        if (ownRoom.current === own) ownRoom.current = null;
        dropCorner(was);
      };
      const since = mark.current;
      if (tools === null || since === null) {
        forget();
        return;
      }
      tools.query<Entry[]>("history", { from: since + 1, limit: 2 }).then((after) => {
        if (!keepsCorner(since, own, after)) forget();
      }, forget);
    },
    [tools, dropCorner],
  );
  /** The room this tool sent has its history entry: a change drawn meanwhile is checked now. */
  const roomPlaced = (answer: ApplyAnswer) => {
    ownRoom.current = answer.entry.sequence;
    seen.current = Math.max(seen.current, answer.entry.sequence);
    const was = deferred.current;
    deferred.current = null;
    if (was !== null) checkCorner(answer.entry.sequence, was);
  };
  /** The Room tool sends a room: the core's last entry is read first, in order before it. */
  const sendingRoom = () => {
    ownRoom.current = "sending";
    mark.current = null;
    if (tools === null) return;
    void lastSequence(
      (from, limit) => tools.query<Entry[]>("history", { from, limit }),
      seen.current,
      HISTORY_PAGE,
    ).then(
      (n) => {
        if (ownRoom.current === "sending") mark.current = n;
        seen.current = Math.max(seen.current, n);
      },
      () => undefined,
    );
  };
  /** The room this tool sent was refused: a change drawn meanwhile drops the corner. */
  const roomRefused = () => {
    ownRoom.current = null;
    const was = deferred.current;
    deferred.current = null;
    if (was !== null) dropCorner(was);
  };
  const lastModel = useRef(snapshot);
  useEffect(() => {
    const landed = lastModel.current !== snapshot;
    lastModel.current = snapshot;
    const own = ownRoom.current;
    if (landed && own === "sending") {
      deferred.current ??= pendingCorner.current;
      return;
    }
    if (landed && typeof own === "number") {
      checkCorner(own, pendingCorner.current);
      return;
    }
    ownRoom.current = null;
    deferred.current = null;
    dropCorner();
  }, [snapshot, planning, checkCorner, dropCorner]);

  // Undo and Redo themselves drop the pending room, whenever they reach the core (F15).
  const lastMoves = useRef(historyMoves);
  useEffect(() => {
    if (lastMoves.current === historyMoves) return;
    lastMoves.current = historyMoves;
    ownRoom.current = null;
    mark.current = null;
    deferred.current = null;
    dropCorner();
  }, [historyMoves, dropCorner]);

  // A finding chosen in the planning checks centres the plan on its point.
  const focused = useRef(focus?.n ?? 0);
  useEffect(() => {
    if (focus === null || focus.n === focused.current) return;
    focused.current = focus.n;
    const el = root.current;
    if (el !== null) setCamera(centreOn(cam.current, focus.at, panelInsets(el)));
  }, [focus, setCamera]);

  /** A room of any outline, by its corners: one command; the room is selected. */
  const placeOutline = (corners: Point[]) => {
    const id = newId();
    setDrawing(EMPTY_FREE);
    sendingRoom();
    void run(outlineRoomCommand(id, corners), (answer) => {
      roomPlaced(answer);
      choose(id);
    }).then((ok) => {
      if (!ok) roomRefused();
    });
  };

  /** A click with the Room, Promote to Room or Grid tool: one command each. */
  const planningClick = (e: ReactPointerEvent, at: Point) => {
    if (tools === null || planning === null) return;
    const names = { room: "Room", "promote-room": "Promote to room", grid: "Grid" };
    const why = missing(planning);
    if (why !== null) {
      refuse(`${names[planning]}: ${why}.`);
      return;
    }
    const failed = (err: unknown) => {
      refuse(message(err));
    };
    if (planning === "room" && roomShape === "outline") {
      // Any outline (B0.18 R48): corners as clicked, closed on the first corner or with Enter.
      const c = freeClick(drawing, at, 10 / ppm);
      setDrawing(c.state);
      if (c.closed !== null) placeOutline(c.closed);
      else
        s().setStatus(
          "Room: click the next corner; click the first corner or press Enter to close.",
        );
      return;
    }
    if (planning === "room") {
      if (roomStart === null) {
        setRoomStart(at);
        s().setStatus("Room: click the opposite corner.");
        return;
      }
      const id = newId();
      setRoomStart(null);
      sendingRoom();
      roomCommand(tools, id, roomStart, at).then(
        (c) =>
          run(c, (answer) => {
            roomPlaced(answer);
            choose(id);
          }).then((ok) => {
            if (!ok) roomRefused();
          }),
        (err: unknown) => {
          roomRefused();
          failed(err);
        },
      );
      return;
    }
    const [sx, sy] = screenAt(e);
    const hit = scene.current?.pick(sx, sy, cam.current.width, cam.current.height) ?? null;
    const kind = objects.find((o) => o.id === hit)?.kind;
    if (planning === "promote-room") {
      // The selected box or free shape, as Promote to Block takes it; else the one clicked.
      const sketch = (id: string | null) => {
        const k = objects.find((o) => o.id === id)?.kind;
        return k === "box" || k === "free";
      };
      const target = sketch(selection) ? selection : sketch(hit) ? hit : null;
      if (target === null) {
        refuse("Promote to room: select or click a box or a free shape.");
        return;
      }
      s().use(control("concept.edit.select"));
      void run(promoteRoom(target), () => {
        choose(target);
      });
      return;
    }
    if (hit === null || kind !== "block") {
      refuse("Grid: click inside a block.");
      return;
    }
    if (units !== null)
      gridCommand(tools, newId(), hit, snapped(at), units).then((c) => run(c), failed);
  };

  const worldAt = (e: { clientX: number; clientY: number }): Point => {
    const r = root.current?.getBoundingClientRect();
    return toWorld(cam.current, [e.clientX - (r?.left ?? 0), e.clientY - (r?.top ?? 0)]);
  };
  const screenAt = (e: { clientX: number; clientY: number }): Point => {
    const r = root.current?.getBoundingClientRect();
    return [e.clientX - (r?.left ?? 0), e.clientY - (r?.top ?? 0)];
  };
  const snapped = (p: Point, except: string | null = null): Point =>
    snapPoint(p, targetsOf(objects, plotOutline, except, ppm), ppm, snapOn).point;

  const place = (at: Point) => {
    const id = newId();
    const o = optionsNow.current;
    if (tool === "box")
      void run(addBox(id, at, o), () => {
        choose(id);
      });
    else if (tool === "bubble")
      void run(addBubble(id, at, o.area), () => {
        choose(id);
      });
  };

  const measureClick = (p: Point) => {
    const points = measure.points.length >= 2 ? [p] : [...measure.points, p];
    setMeasure({ points });
    if (points.length === 2 && tools !== null) {
      void tools
        .call<MeasureAnswer>("measure", { points })
        .then((a) => {
          setMeasure((m) => (m.points === points ? { points, total: a.total } : m));
        })
        .catch((e: unknown) => {
          s().setStatus(message(e));
        });
    }
  };

  const click = (e: ReactPointerEvent) => {
    if (planning !== null) {
      planningClick(e, worldAt(e));
      return;
    }
    const p = snapped(worldAt(e));
    if (tool === "box" || tool === "bubble") {
      place(p);
      return;
    }
    if (tool === "free") {
      const c = freeClick(drawing, p, 10 / ppm);
      setDrawing(c.state);
      if (c.closed !== null) {
        const id = newId();
        void run(addFree(id, c.closed, optionsNow.current.floorHeight), () => {
          choose(id);
        });
      }
      return;
    }
    if (tool === "measure") {
      measureClick(p);
      return;
    }
    const [sx, sy] = screenAt(e);
    const hit = scene.current?.pick(sx, sy, cam.current.width, cam.current.height) ?? null;
    if (tool === "delete" && hit !== null) {
      s().use(control("concept.edit.select"));
      void run(remove(hit), () => {
        s().select(null);
      });
    } else if (tool === "promote" && hit !== null) {
      s().use(control("concept.edit.select"));
      void run(promote(hit), () => {
        choose(hit);
      });
    } else choose(hit);
  };

  const startShapeDrag = (e: ReactPointerEvent, object: string, shape: Shape, handle: string) => {
    const start = screenAt(e);
    drag.current = {
      kind: "shape",
      id: e.pointerId,
      object,
      shape,
      handle,
      start,
      from: worldAt(e),
      moved: false,
      result: null,
    };
    root.current?.setPointerCapture(e.pointerId);
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (passive) return;
    if (e.target instanceof Element && e.target.closest("[data-tool-options]") !== null) return;
    root.current?.focus();
    const at = screenAt(e);
    if (e.button === 1) {
      drag.current = { kind: "pan", id: e.pointerId, last: at, start: at, moved: false };
      root.current?.setPointerCapture(e.pointerId);
      e.preventDefault();
      return;
    }
    if (e.button !== 0) return;
    if (tool !== null && EDIT_TOOLS.includes(tool)) {
      const hit = scene.current?.pick(at[0], at[1], cam.current.width, cam.current.height) ?? null;
      const o = objects.find((x) => x.id === hit);
      const shape = o?.answer === undefined ? null : shapeOf(o.answer.parameters);
      if (hit !== null && shape !== null) {
        if (hit !== selection) choose(hit);
        startShapeDrag(e, hit, shape, "move");
        return;
      }
    }
    drag.current = { kind: "pan", id: e.pointerId, last: at, start: at, moved: false };
    root.current?.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (tool === "free" || tool === "measure") setHover(snapped(worldAt(e)));
    if (planning === "room" && (roomStart !== null || drawing.points.length > 0))
      setHover(worldAt(e));
    if (d === null || d.id !== e.pointerId) return;
    const at = screenAt(e);
    if (d.kind === "pan") {
      if (!d.moved && Math.hypot(at[0] - d.start[0], at[1] - d.start[1]) < DRAG_PX) return;
      d.moved = true;
      pan(at[0] - d.last[0], at[1] - d.last[1]);
      d.last = at;
      return;
    }
    if (!d.moved && Math.hypot(at[0] - d.start[0], at[1] - d.start[1]) < DRAG_PX) return;
    d.moved = true;
    const r = dragResult(d.object, d.shape, d.handle, d.from, worldAt(e), {
      step,
      snap: (p) => snapped(p, d.object),
    });
    d.result = r;
    const outline = r.preview.outline;
    setPreview({
      object: d.object,
      affine: r.preview.affine,
      ...(outline === undefined ? {} : { outline }),
    });
    scene.current?.setPreview(d.object, r.preview.affine, outline !== undefined);
    const affine = r.preview.affine;
    setCarry(
      d.handle === "move" || d.handle === "rotate"
        ? { block: d.object, through: (p) => applyAffine(affine, p) }
        : null,
    );
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (d === null || d.id !== e.pointerId) {
      return;
    }
    drag.current = null;
    if (!d.moved) {
      if (d.kind === "pan" && e.button === 0) click(e);
      return;
    }
    if (d.kind !== "shape") return;
    const command = d.result?.command ?? null;
    if (command === null || snapshot === null) {
      setPreview(null);
      setCarry(null);
      scene.current?.setPreview(null, null);
      return;
    }
    pending.current = snapshot.hash;
    void run(command);
  };

  const onWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    if (passive) return;
    zoom(screenAt(e), WHEEL_STEP ** -e.deltaY);
  };

  // One grid step per arrow press on a handle: one command each.
  const nudgeHandle = (h: Handle, key: string) => {
    if (selected === undefined || selectedShape === null) return false;
    const unit = step ?? 0.1;
    if (h.kind === "rotate") {
      const turn = key === "ArrowLeft" || key === "ArrowUp" ? Math.PI / 12 : -Math.PI / 12;
      void run({
        name: "object.transform",
        version: 1,
        args: { id: selected.id, rotate: turn, with_contents: true },
      });
      return true;
    }
    const move: Record<string, Point> = {
      ArrowRight: [unit, 0],
      ArrowLeft: [-unit, 0],
      ArrowUp: [0, unit],
      ArrowDown: [0, -unit],
    };
    const by = move[key];
    if (by === undefined) return false;
    const r = dragResult(
      selected.id,
      selectedShape,
      h.id,
      h.at,
      [h.at[0] + by[0], h.at[1] + by[1]],
      {
        step,
      },
    );
    if (r.command !== null) void run(r.command);
    return true;
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.target !== root.current) return;
    const c = cam.current;
    const arrows: Record<string, Point> = {
      ArrowRight: [1, 0],
      ArrowLeft: [-1, 0],
      ArrowUp: [0, 1],
      ArrowDown: [0, -1],
    };
    const dir = arrows[e.key];
    if (dir !== undefined) {
      if (selected !== undefined && selectedShape !== null) {
        const unit = step ?? 0.1;
        void run({
          name: "object.transform",
          version: 1,
          args: { id: selected.id, move: [dir[0] * unit, dir[1] * unit], with_contents: true },
        });
      } else pan(-dir[0] * KEY_PAN, dir[1] * KEY_PAN);
    } else if (e.key === "+" || e.key === "=") zoom([c.width / 2, c.height / 2], 1.25);
    else if (e.key === "-") zoom([c.width / 2, c.height / 2], 0.8);
    else if (e.key === "Enter") {
      if (tool === "box" || tool === "bubble")
        place(snapped(toWorld(c, [c.width / 2, c.height / 2])));
      else if (tool === "free" && drawing.points.length >= 3) {
        const id = newId();
        const points = drawing.points;
        setDrawing(EMPTY_FREE);
        void run(addFree(id, points, optionsNow.current.floorHeight), () => {
          choose(id);
        });
      } else if (planning === "room" && roomShape === "outline" && drawing.points.length >= 3)
        placeOutline(drawing.points);
      else return;
    } else if (e.key === "Backspace" && (tool === "free" || planning === "room")) {
      setDrawing({ points: drawing.points.slice(0, -1) });
    } else if ((e.key === "Delete" || e.key === "Backspace") && selection !== null) {
      const id = selection;
      void run(remove(id), () => {
        s().select(null);
      });
    } else if (e.key === "Escape") {
      if (drawing.points.length > 0) setDrawing(EMPTY_FREE);
      else if (measure.points.length > 0) setMeasure({ points: [] });
      else if (roomStart !== null) setRoomStart(null);
      else s().select(null);
    } else return;
    e.preventDefault();
    e.stopPropagation();
  };

  // What is drawn over the model, in screen pixels.
  const c = cam.current;
  const sp = (p: Point) => toScreen(c, p);
  const through = (id: string, p: Point): Point =>
    preview?.object === id && preview.outline === undefined ? applyAffine(preview.affine, p) : p;
  const shownLayers = [
    ...new Set(objects.filter((o) => shown(o.kind)).map((o) => layerOf(o.kind))),
  ].sort();
  const editing = tool !== null;
  // The part of the window that panels leave free: every tool's options stand in its middle and
  // wrap to its width, so no panel covers them (B0.18 R50, fault F1).
  const hasOptions = planning !== null || tool === "box" || tool === "bubble";
  // Measured again after every change of the panels or the window, once the docks are drawn, so
  // the bar moves when a panel opens, closes or is resized while its tool is armed.
  const panels = useShell((s) => s.panels);
  const screenState = useShell((s) => s.screen);
  const [freeInsets, setFreeInsets] = useState<Insets | null>(null);
  useLayoutEffect(() => {
    const now = hasOptions && root.current !== null ? panelInsets(root.current) : null;
    setFreeInsets((was) =>
      now !== null && was !== null && now.left === was.left && now.right === was.right ? was : now,
    );
  }, [hasOptions, panels, screenState, c.width]);
  const freeStyle =
    freeInsets === null
      ? undefined
      : ({
          left: freeInsets.left + (c.width - freeInsets.left - freeInsets.right) / 2,
          "--free-width": `${String(c.width - freeInsets.left - freeInsets.right)}px`,
        } as CSSProperties);
  const handles =
    editing && selected !== undefined && selectedShape !== null && shown(selected.kind)
      ? handlesOf(selectedShape, ppm)
      : [];
  const origin = sp([0, 0]);
  const grid = (step ?? gridStep(ppm)) * ppm;
  const marker = camera3d === null ? null : { at: eye(camera3d), target: camera3d.target };

  return (
    <div
      ref={root}
      className={`plan${passive ? " is-passive" : ""}${following && mapShown ? "" : " is-ground"}`}
      data-plan
      data-tool={tool ?? "site"}
      data-shown={JSON.stringify(shownLayers)}
      {...(snapshot === null ? {} : { "data-hash": snapshot.hash })}
      {...(ready ? { "data-ready": "" } : {})}
      tabIndex={0}
      role="application"
      aria-label="Plan drawing"
      aria-roledescription="plan"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        drag.current = null;
        setPreview(null);
        setCarry(null);
        scene.current?.setPreview(null, null);
      }}
      onWheel={onWheel}
      onKeyDown={onKeyDown}
    >
      <div className={`plan-map${mapShown ? "" : " is-hidden"}`}>
        <SiteMap />
      </div>
      <div
        className="plan-grid"
        style={{
          backgroundSize: `${String(grid)}px ${String(grid)}px`,
          backgroundPosition: `${String(origin[0])}px ${String(origin[1])}px`,
        }}
      />
      <canvas ref={canvas} className="plan-canvas" />
      {noGraphics && <NoGraphics what="plan" />}
      {!planningOff && (
        <div className="planning-host">
          <PlanningData />
          <PanelBoundary code="web.planning.failed" message="This panel stopped working." showError>
            <PlanningLayer
              sp={sp}
              ws={(p) => toWorld(c, p)}
              editable={tool === "select" || tool === "move"}
              step={step ?? 0.1}
              carry={carry}
            />
          </PanelBoundary>
        </div>
      )}
      {!rulesOff && (
        <PanelBoundary code="web.rules.failed" message="The envelope stopped working." showError>
          <RulesLayer sp={sp} moving={moving} />
        </PanelBoundary>
      )}
      <svg className="plan-overlay" aria-hidden="true">
        {selected !== undefined && selectedShape !== null && shown(selected.kind) && (
          <g data-selection={selected.id}>
            {selectedShape.type === "bubble" ? (
              <circle
                className="plan-select"
                cx={sp(through(selected.id, selectedShape.centre))[0]}
                cy={sp(through(selected.id, selectedShape.centre))[1]}
                r={(selected.answer?.values.radius ?? 0) * ppm}
              />
            ) : (
              <polygon
                className="plan-select"
                points={(preview?.object === selected.id && preview.outline !== undefined
                  ? preview.outline
                  : outlineOf(selectedShape, ppm).map((p) => through(selected.id, p))
                )
                  .map((p) => sp(p).join(","))
                  .join(" ")}
              />
            )}
            {selectedShape.type === "box" && handles.length > 0 && (
              <line
                className="plan-stem"
                x1={sp(through(selected.id, handles[2]?.at ?? [0, 0]))[0]}
                y1={sp(through(selected.id, handles[2]?.at ?? [0, 0]))[1]}
                x2={sp(through(selected.id, handles[8]?.at ?? [0, 0]))[0]}
                y2={sp(through(selected.id, handles[8]?.at ?? [0, 0]))[1]}
              />
            )}
          </g>
        )}
        {planning === "room" && roomStart !== null && hover !== null && (
          <polygon
            className="plan-drawing"
            points={[roomStart, [hover[0], roomStart[1]], hover, [roomStart[0], hover[1]]]
              .map((p) => sp(p as Point).join(","))
              .join(" ")}
          />
        )}
        {drawing.points.length > 0 && (
          <polyline
            className="plan-drawing"
            points={[...drawing.points, ...(hover === null ? [] : [hover])]
              .map((p) => sp(p).join(","))
              .join(" ")}
          />
        )}
        {measure.points.length > 0 && (
          <polyline
            className="plan-measure"
            points={[
              ...measure.points,
              ...(measure.points.length === 1 && hover !== null ? [hover] : []),
            ]
              .map((p) => sp(p).join(","))
              .join(" ")}
          />
        )}
        {marker !== null && (
          <g
            data-camera-marker
            className="plan-camera"
            transform={markerTransform(
              sp([marker.at[0], marker.at[1]]),
              sp([marker.target[0], marker.target[1]]),
              c.width,
              c.height,
            )}
          >
            <path d="M0 0 L22 -9 L22 9 Z" className="plan-camera-cone" />
            <circle r="4" className="plan-camera-eye" />
          </g>
        )}
      </svg>
      <div className="plan-labels">
        {objects.map((o) => {
          if (o.answer === undefined || !shown(o.kind)) return null;
          const shape = shapeOf(o.answer.parameters);
          const area = o.answer.values.area ?? o.answer.values.footprint_area;
          if (shape === null || area === undefined || units === null) return null;
          const at =
            preview?.object === o.id && preview.outline !== undefined
              ? labelAt({ type: "free", outline: preview.outline.map(([x, y]) => [x, y, 0]) })
              : through(o.id, labelAt(shape));
          const [x, y] = sp(at);
          return (
            <span
              key={o.id}
              className={`plan-label${covered.includes(o.id) ? " is-hidden" : ""}`}
              data-label-for={o.id}
              style={{ left: x, top: y }}
            >
              {formatQuantity(area, "area", units)}
            </span>
          );
        })}
        {measure.total !== undefined && measure.points.length === 2 && units !== null && (
          <span
            className="plan-label is-measure"
            data-measure
            style={{
              left: (sp(measure.points[0] ?? [0, 0])[0] + sp(measure.points[1] ?? [0, 0])[0]) / 2,
              top: (sp(measure.points[0] ?? [0, 0])[1] + sp(measure.points[1] ?? [0, 0])[1]) / 2,
            }}
          >
            {/* A measurement keeps the precision of a typed field: to the millimetre or 1/8″. */}
            {formatQuantity(measure.total, "length", units, "field")}
          </span>
        )}
      </div>
      {selected !== undefined &&
        handles.map((h) => {
          const [x, y] = sp(through(selected.id, h.at));
          return (
            <button
              key={h.id}
              type="button"
              className={`plan-handle is-${h.kind}`}
              data-handle={h.id}
              aria-label={HANDLE_NAMES[h.kind](h.id)}
              style={{ left: x, top: y }}
              onPointerDown={(e) => {
                if (e.button !== 0 || selectedShape === null) return;
                e.stopPropagation();
                startShapeDrag(e, selected.id, selectedShape, h.id);
              }}
              onKeyDown={(e) => {
                if (nudgeHandle(h, e.key)) {
                  e.preventDefault();
                  e.stopPropagation();
                }
              }}
            />
          );
        })}
      <div className="plan-north" aria-label="North" role="img">
        <svg
          viewBox="-12 -12 24 24"
          style={{
            transform: `rotate(${String(-(site.info?.location?.north_angle_deg ?? 0))}deg)`,
          }}
        >
          <path d="M0 -10 L5 6 L0 3 L-5 6 Z" />
        </svg>
        <span>N</span>
      </div>
      {planning !== null && (
        <div
          className="plan-options planning-options"
          style={freeStyle}
          data-tool-options
          role="group"
          aria-label="Tool options"
        >
          <PlanningOptions tool={planning} />
        </div>
      )}
      {(tool === "box" || tool === "bubble") && units !== null && (
        <div
          className="plan-options"
          style={freeStyle}
          data-tool-options
          role="group"
          aria-label="Tool options"
        >
          {tool === "box" ? (
            <>
              <Field
                label="Width"
                value={formatQuantity(options.width, "length", units, "field")}
                onCommit={(t) => {
                  readOption(t, "length", "Width", (o, v) => ({ ...o, width: v }));
                }}
              />
              <Field
                label="Depth"
                value={formatQuantity(options.depth, "length", units, "field")}
                onCommit={(t) => {
                  readOption(t, "length", "Depth", (o, v) => ({ ...o, depth: v }));
                }}
              />
              <Field
                label="Floor height"
                value={formatQuantity(options.floorHeight, "length", units, "field")}
                onCommit={(t) => {
                  readOption(t, "length", "Floor height", (o, v) => ({ ...o, floorHeight: v }));
                }}
              />
            </>
          ) : (
            <Field
              label="Area"
              // Areas to 0.01, as Properties shows them.
              value={formatQuantity(options.area, "area", units)}
              onCommit={(t) => {
                readOption(t, "area", "Area", (o, v) => ({ ...o, area: v }));
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}

/** How far in from the window's edge the camera marker stays, px. */
const MARKER_MARGIN = 40;

/**
 * Where the 3D camera's marker is drawn, pointing at what the camera looks at. A camera beyond
 * the window is drawn at the window's edge, on the line from its target, so it stays in sight.
 * A screen placement only.
 */
function markerTransform(eyeAt: Point, target: Point, width: number, height: number): string {
  const inside = (p: Point) =>
    p[0] >= MARKER_MARGIN &&
    p[0] <= width - MARKER_MARGIN &&
    p[1] >= MARKER_MARGIN &&
    p[1] <= height - MARKER_MARGIN;
  let at = eyeAt;
  if (!inside(eyeAt) && inside(target)) {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      const p: Point = [
        target[0] + (eyeAt[0] - target[0]) * mid,
        target[1] + (eyeAt[1] - target[1]) * mid,
      ];
      if (inside(p)) lo = mid;
      else hi = mid;
    }
    at = [target[0] + (eyeAt[0] - target[0]) * lo, target[1] + (eyeAt[1] - target[1]) * lo];
  }
  const turn = (Math.atan2(target[1] - at[1], target[0] - at[0]) * 180) / Math.PI;
  return `translate(${at.join(",")}) rotate(${String(turn)})`;
}

const SIDE_NAMES: Record<string, string> = {
  "edge+x": "east side",
  "edge-x": "west side",
  "edge+y": "north side",
  "edge-y": "south side",
  "corner++": "north-east corner",
  "corner+-": "south-east corner",
  "corner-+": "north-west corner",
  "corner--": "south-west corner",
};

const HANDLE_NAMES: Record<Handle["kind"], (id: string) => string> = {
  edge: (id) => `Stretch the ${SIDE_NAMES[id] ?? "side"}: arrow keys`,
  corner: (id) => `Stretch from the ${SIDE_NAMES[id] ?? "corner"}: arrow keys`,
  rotate: () => "Turn: left and right arrow keys, 15° a press",
  vertex: (id) => `Move corner ${String(Number(id.slice(6)) + 1)}: arrow keys`,
};
