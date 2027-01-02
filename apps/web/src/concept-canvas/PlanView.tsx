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
import { PlainButton } from "../design/parts.js";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  useId,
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
import { SITE_TOOLS } from "../plot-entry/tools.js";
import { NoGraphics } from "../viewport3d/NoGraphics.js";
import type {
  ApplyAnswer,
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
import { fitInsets, panelInsets, type Insets } from "../shell/insets.js";
import { layerFaint, layerOf, layerShown } from "../shell/layers.js";
import { sideAt } from "../rules/edges.js";
import { sideName, sideOf } from "../rules/PlotSides.js";
import { useRules } from "../rules/store.js";
import { RulesLayer } from "../rules/RulesLayer.js";
import { READY, valuesPlace, type DrawnKind } from "../shell/store.js";
import { useUnfinished } from "../shell/unfinished.js";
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
import { gridBus, scaleBus } from "./scaleBus.js";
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
import { PanelBoundary, planted } from "../panels/PanelBoundary.js";
import { PlanningData } from "../planning/PlanningData.js";
import { PlanningLayer } from "../planning/PlanningLayer.js";
import { PlanningOptions } from "../planning/PlanningOptions.js";
import { shownRooms, usePlanning, type Carry } from "../planning/store.js";
import {
  gridCommand,
  missing,
  outlineRoomCommand,
  planningToolOf,
  promoteRoom,
  roomCommand,
  PLACING,
  PLACING_GRID,
  sendPlaced,
} from "../planning/tools.js";
import { isOff } from "../shell/switches.js";
import { AnnotationLayer } from "../annotations/AnnotationLayer.js";
import { GhostShapes, GhostWords } from "./Ghosts.js";
import { ModelSizes } from "./ModelSizes.js";
import { SheetLayer } from "../annotations/SheetLayer.js";
import { useSheet } from "../annotations/sheetStore.js";
import { useAnnotations } from "../annotations/store.js";
import { gridStep, snapPoint, type Point, type SnapTargets } from "./snap.js";
import {
  addBox,
  addBubble,
  addFree,
  EMPTY_FREE,
  freeClick,
  freshName,
  namesOf,
  newId,
  promote,
  remove,
  toolOf,
  type FreeDrawing,
  type Tool,
} from "./tools.js";
import { addHook } from "../state/pageLink.js";
import { Cut, SectionLines } from "../views/SectionLines.js";
import { useLook, usePlanShows } from "../views/look.js";
import { lockOf } from "../views/layers.js";
import { nextName, placeOf, useViews } from "../views/store.js";
import "./plan.css";

/** Pixels a press must travel before it is a drag rather than a click. */
const DRAG_PX = 3;

/** Margin round a fitted drawing, px. */
const FIT_MARGIN = 24;
/** How far beside an element a click still counts as on it, in pixels. */
const EDGE_REACH = 3;
/** The free width from which the planning tools' options stand in one line, in pixels. */
const OPTIONS_LINE = 760;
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

/** How near a side of the plot a press may fall, px. */
const SIDE_REACH = 8;

/** Whether what is chosen is drawn on the plan, and so can be deleted there: neither the plot nor
 * a level, which holds rooms, goes by a key pressed on the drawing. */
const onPlan = (id: string) =>
  id !== "site" && !usePlanning.getState().levels.some((l) => l.id === id);

/** Whether a person has left the camera where Fit put it. */
const asFitted = (was: PlanCamera, now: PlanCamera) =>
  Math.hypot(now.cx - was.cx, now.cy - was.cy) * now.ppm < 2 &&
  Math.abs(now.ppm / was.ppm - 1) < 0.01;

export function PlanView() {
  const snapshot = useSnapshot();
  const tools = useModelTools();
  const site = useSite();
  const newScreen = useShell((x) => x.newScreen);
  const plotSide = useShell((x) => x.plotSide);
  const plotSides = useRules((x) => x.sides);
  const plotCorners = site.info?.plot?.outline ?? null;
  const pin = usePin();
  const map = site.map;
  const activeTool = useShell((s) => s.activeTool);
  const selection = useShell((s) => s.selection);
  const snapOn = useShell((s) => s.snap);
  const { layers, style, grid: gridShown } = useLook("plan");
  const planShows = usePlanShows();
  const historyMoves = useShell((s) => s.historyMoves);
  const fitCount = useShell((s) => s.fits.plan);
  const theme = useShell((s) => s.theme);
  const tool = toolOf(activeTool);
  // B0.12 module F: the Room, Promote to Room and Grid tools, unless switched off.
  const planningOff = isOff("web.planning");
  const rulesOff = isOff("web.rules");
  const planning = planningOff ? null : planningToolOf(activeTool);
  const [roomStart, setRoomStart] = useState<Point | null>(null);
  const focus = usePlanning((p) => p.focus);
  const roomShape = usePlanning((p) => p.choice.shape);
  // B0.21: annotations, off until the person switches them on.
  const annotated = useAnnotations((a) => a.on) && !newScreen;
  const levels = usePlanning((p) => p.levels);
  const spaces = usePlanning((p) => p.spaces);
  const level = usePlanning((p) => p.choice.level);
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
  /** The start of a section line that is being drawn (B0.28). */
  const [cutStart, setCutStart] = useState<Point | null>(null);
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
  // A tool that works on the map shows it, whatever the layer says (B0.27 R21).
  const siteTool = SITE_TOOLS[activeTool ?? ""];
  const mapShown = layerShown(layers, "map") || siteTool === "trace" || siteTool === "pin";
  const passive = tool === null && planning === null;
  const following = follow && pin !== null && map !== null;
  const ppm = cam.current.ppm;
  // On the new screen a project in feet has its grid, and so its Snap, in feet and inches.
  const inFeet = useUnits()?.system === "imperial" && newScreen;
  const spacing = gridStep(ppm, inFeet);
  const step = snapOn ? spacing : null;
  useEffect(() => {
    gridBus.plan.set(spacing);
    return () => {
      gridBus.plan.set(null);
    };
  }, [spacing]);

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
    scene.current?.setShown((id, kind) => {
      if (!shown(kind) || planShows?.above.includes(id) === true) return "hidden";
      const faint = layerFaint(layers, layerOf(kind)) || planShows?.below.includes(id) === true;
      return faint ? "faint" : "shown";
    });
  }, [shown, layers, planShows]);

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
    if (!Number.isFinite(b.minX)) return null;
    // The new screen fits the drawing with the text and the bubbles that belong to it.
    const sheet = newScreen ? useSheet.getState().answer : null;
    const around = (at: number[], reach: number) => {
      const [x = 0, y = 0] = at;
      b.minX = Math.min(b.minX, x - reach);
      b.minY = Math.min(b.minY, y - reach);
      b.maxX = Math.max(b.maxX, x + reach);
      b.maxY = Math.max(b.maxY, y + reach);
    };
    for (const l of sheet?.labels ?? []) {
      const a = (l.angle * Math.PI) / 180;
      const [w, h] = [l.size[0] / 2, l.size[1] / 2];
      for (const [i, j] of [
        [w, h],
        [w, -h],
        [-w, h],
        [-w, -h],
      ] as const)
        around(
          [
            l.at[0] + i * Math.cos(a) - j * Math.sin(a),
            l.at[1] + i * Math.sin(a) + j * Math.cos(a),
          ],
          0,
        );
    }
    for (const bubble of sheet?.bubbles ?? []) around(bubble.at, sheet?.bubble_radius ?? 0);
    return b;
  }, [snapshot, newScreen]);

  const lastFit = useRef<PlanCamera | null>(null);
  // The state of the model whose text was not there yet when the plan was fitted, else null.
  const awaited = useRef<number | null>(null);
  const fitView = useCallback(() => {
    const b = bounds();
    const el = root.current;
    if (b === null || el === null) return;
    // Text about the drawing is part of what is fitted, so it needs no margin of its own; above
    // it a tool's options stand.
    const insets = fitInsets(el);
    const target = newScreen
      ? fitTo(cam.current, b, { ...insets, top: insets.top + FIT_MARGIN / 2 }, FIT_MARGIN / 2)
      : fitTo(cam.current, b, insets, FIT_MARGIN);
    lastFit.current = target;
    const text = useSheet.getState();
    const there = text.answer !== null && text.revision === snapshot?.revision;
    awaited.current = there ? null : (snapshot?.revision ?? null);
    if (!following) {
      setCamera(target);
      return;
    }
    const c = cam.current;
    map.zoomAround({ x: c.width / 2, y: c.height / 2 }, target.ppm / c.ppm);
    const [px, py] = toScreen(cam.current, [target.cx, target.cy]);
    map.panBy(c.width / 2 - px, c.height / 2 - py);
  }, [bounds, following, map, setCamera, newScreen, snapshot]);

  // The plot opens fitted, when there is no map to follow. A project that opens with objects
  // and no plot opens fitted to its objects, clear of the panels (B0.18 R50, note N1).
  const opened = useRef(false);
  const windowWidth = cam.current.width;
  useEffect(() => {
    if (fitted.current || following || cam.current.width <= 1 || snapshot === null) return;
    const opening = !opened.current;
    opened.current = true;
    const plot = snapshot.objects.some((o) => o.kind === "plot");
    if (plot || (opening && bounds() !== null)) {
      fitted.current = true;
      fitView();
    }
    // `windowWidth`: a plan shown again has its model before it knows its size.
  }, [snapshot, following, fitView, bounds, windowWidth]);

  // On the new screen a project with a pin opens fitted to its plot too, once for each map: the
  // map alone would show the street, with the plot too small for its names (judge's fault 1).
  const fittedMap = useRef<unknown>(null);
  useEffect(() => {
    if (!newScreen || !following || fittedMap.current === map || cam.current.width <= 1) return;
    if (snapshot?.objects.some((o) => o.kind === "plot") !== true) return;
    fittedMap.current = map;
    fitView();
  }, [newScreen, following, map, snapshot, fitView, windowWidth]);

  // The new screen's foot comes closer or goes further, about the middle (B0.24 R16).
  const asked = useShell((s) => s.zooms.plan);
  const zoomed = useRef(asked.count);
  useEffect(() => {
    if (zoomed.current === asked.count) return;
    zoomed.current = asked.count;
    const { width, height } = cam.current;
    zoom([width / 2, height / 2], asked.factor);
  }, [asked, zoom]);

  const fits = useRef(fitCount);
  useEffect(() => {
    if (fits.current === fitCount) return;
    fits.current = fitCount;
    fitView();
  }, [fitCount, fitView]);

  // A plan still as it was fitted is fitted again when its window changes size, as from one
  // window to two: else the plot slides behind a panel (D-171). One a person moved stays.
  useEffect(() => {
    const was = lastFit.current;
    const now = cam.current;
    if (was === null || was.width === now.width) return;
    if (asFitted(was, now)) fitView();
    else lastFit.current = null;
  }, [windowWidth, fitView]);
  // The text comes a moment after the drawing: a plan still as it was fitted takes it in, once.
  // So does one fitted to a plot just drawn, whose text was still that of before (B0.26 F10).
  const textOf = useSheet((x) => (x.answer === null ? null : x.revision));
  const fitNow = useRef(fitView);
  useEffect(() => {
    fitNow.current = fitView;
  });
  useEffect(() => {
    const was = lastFit.current;
    if (!newScreen || textOf === null || awaited.current === null || textOf < awaited.current)
      return;
    awaited.current = null;
    if (was !== null && asFitted(was, cam.current)) fitNow.current();
  }, [newScreen, textOf]);

  // The test hooks (D-045): where a point of the grid is on the page, and the camera.
  useEffect(
    () =>
      addHook("plan", {
        toScreen: (x, y) => {
          const r = root.current?.getBoundingClientRect();
          const [sx, sy] = toScreen(cam.current, [x, y]);
          return { x: (r?.left ?? 0) + sx, y: (r?.top ?? 0) + sy };
        },
        camera: () => {
          const { cx, cy, ppm, width, height } = cam.current;
          return { cx, cy, ppm, width, height };
        },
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
      ownSent.current = true;
      return tools
        .apply(command)
        .then((answer) => {
          if (refused.current !== null && s().status === refused.current) s().setStatus(READY);
          refused.current = null;
          after?.(answer as ApplyAnswer);
          return true;
        })
        .catch((e: unknown) => {
          // A refused command changes nothing: the next change is not this view's own.
          ownSent.current = false;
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

  /** Deletes what is drawn, and names the rooms that went with it. */
  const deleteIt = useCallback(
    (id: string) => {
      const { spaces } = usePlanning.getState();
      void run(remove(id), ({ removed }) => {
        s().select(null);
        const rooms = spaces.filter((r) => r.id !== id && removed.includes(r.id));
        if (rooms.length > 0)
          s().setStatus(
            `Deleted, with ${rooms.length === 1 ? "its room" : "its rooms"}: ${rooms.map((r) => r.name).join(", ")}. Undo brings all back.`,
          );
      });
    },
    [run, s],
  );

  const choose = useCallback(
    (id: string | null) => {
      s().select(id);
      if (id !== null) {
        const o = objects.find((x) => x.id === id);
        s().setStatus(
          `Selected ${labelOf(o)}: drag it or its handles, or type in ${valuesPlace(s())}.`,
        );
      }
    },
    [objects, s],
  );

  // Delete and Promote act on the selection at once when it is chosen; else on the next pick.
  useEffect(() => {
    if ((tool !== "delete" && tool !== "promote") || selection === null) return;
    // With the plot or a level chosen the tool waits for a pick.
    if (!onPlan(selection)) return;
    const id = selection;
    s().use(control("concept.edit.select"));
    if (tool === "delete") deleteIt(id);
    else
      void run(promote(id), () => {
        choose(id);
      });
  }, [tool, selection, run, choose, s]);

  // Leaving a tool, or changing the Room tool's shape, ends what it was drawing. A tool is left
  // only once its work is finished or discarded (B0.19, D-152); a measure is a reading, ended
  // without asking, whose last value stays in the status bar (R8).
  const lastReading = useRef<string | null>(null);
  useEffect(() => {
    setDrawing(EMPTY_FREE);
    setMeasure({ points: [] });
    setRoomStart(null);
    setCutStart(null);
    const reading = lastReading.current;
    lastReading.current = null;
    if (reading !== null) s().setStatus(`${s().status} Last measure: ${reading}.`);
  }, [tool, activeTool, s]);

  // Unfinished work (B0.19, D-152): the corners of an outline, or a room's first corner, are
  // reported to the shell, so another tool waits and Escape asks before they are dropped.
  const owner = useId();
  const corners = drawing.points.length;
  const work =
    corners > 0
      ? { count: corners, what: corners === 1 ? "corner" : "corners" }
      : roomStart !== null
        ? { count: 1, what: "corner", finish: "a click on the opposite corner" }
        : cutStart !== null
          ? { count: 1, what: "line", finish: "a click where it ends" }
          : null;
  useUnfinished(`plan${owner}`, work, () => {
    setDrawing(EMPTY_FREE);
    setRoomStart(null);
    setCutStart(null);
  });
  if (planted("web.canvas.plan") && work !== null) throw new Error("A fault planted by a test.");

  // A change of the model from elsewhere (an Undo, a Redo, an agent's or another person's
  // command) keeps the work: the person is told, and the core checks it when it is sent (D-152
  // item 5, replacing the drop of B0.18 T22, fault F15). `ownSent`: this view sent the change.
  const ownSent = useRef(false);
  const workNow = useRef(work);
  workNow.current = work;
  const tellChanged = useCallback(() => {
    const w = workNow.current;
    if (w !== null)
      s().setStatus(
        `The model changed. Your ${String(w.count)} ${w.what} ${w.count === 1 ? "is" : "are"} kept and checked when you finish.`,
      );
  }, [s]);
  // The Room tool's Shape is not changed under unfinished work: the choice goes back and the
  // person is told to finish or discard first (D-152, review of B0.19).
  const lastShape = useRef(roomShape);
  useEffect(() => {
    const was = lastShape.current;
    if (was === roomShape) return;
    const w = workNow.current;
    if (w !== null) {
      usePlanning.getState().choose({ shape: was });
      s().setStatus(`Finish or discard the ${w.what} first, then change the shape.`);
      return;
    }
    lastShape.current = roomShape;
  }, [roomShape, s]);
  const lastModel = useRef(snapshot);
  useEffect(() => {
    if (lastModel.current === snapshot) return;
    lastModel.current = snapshot;
    if (ownSent.current) ownSent.current = false;
    else tellChanged();
  }, [snapshot, tellChanged]);
  const lastMoves = useRef(historyMoves);
  useEffect(() => {
    if (lastMoves.current === historyMoves) return;
    lastMoves.current = historyMoves;
    tellChanged();
  }, [historyMoves, tellChanged]);

  // A finding chosen in the planning checks centres the plan on its point.
  const focused = useRef(focus?.n ?? 0);
  useEffect(() => {
    if (focus === null || focus.n === focused.current) return;
    focused.current = focus.n;
    const el = root.current;
    if (el !== null) setCamera(centreOn(cam.current, focus.at, panelInsets(el)));
  }, [focus, setCamera]);

  // Corners stay drawn, and stay unfinished work, until the core accepts their command; a
  // refusal keeps them (B0.19 R6). While they are on their way (`sending`), a click starts a new
  // outline and Enter sends nothing more.
  const sending = useRef<Point[] | null>(null);
  const fresh = (d: FreeDrawing): FreeDrawing => (d.points === sending.current ? EMPTY_FREE : d);
  const sendCorners = (points: Point[], command: RawCommand, id: string) => {
    sending.current = points;
    void run(command, () => {
      setDrawing((now) => (now.points === points ? EMPTY_FREE : now));
      choose(id);
    }).then(() => {
      if (sending.current === points) sending.current = null;
    });
  };
  /** A room of any outline, by its corners: one command; the room is selected. */
  const placeOutline = (corners: Point[]) => {
    const id = newId();
    sendCorners(corners, outlineRoomCommand(id, corners), id);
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
      const c = freeClick(fresh(drawing), at, 10 / ppm);
      if (c.closed !== null) placeOutline(c.closed);
      else {
        setDrawing(c.state);
        s().setStatus(
          "Room: click the next corner; click the first corner or press Enter to close.",
        );
      }
      return;
    }
    if (planning === "room") {
      if (roomStart === null) {
        setRoomStart(at);
        s().setStatus("Room: click the opposite corner.");
        return;
      }
      const id = newId();
      // The next click starts a new room at once; a room the core refuses gives its first
      // corner back, unless a new one was clicked meanwhile (B0.19 R6).
      const start = roomStart;
      const armed = s().activeTool;
      const giveBack = () => {
        // Only to the Room tool still armed, in its rectangle shape.
        if (s().activeTool !== armed || usePlanning.getState().choice.shape !== "rectangle") return;
        setRoomStart((now) => now ?? start);
      };
      setRoomStart(null);
      // As chosen at this click, also when it waits for the one before it.
      const { choice } = usePlanning.getState();
      sendPlaced(
        shellStore,
        PLACING,
        () => roomCommand(tools, id, start, at, snapOn, choice),
        (c) =>
          run(c, () => {
            choose(id);
          }),
      ).then(
        (ok) => {
          if (ok === false) giveBack();
        },
        (err: unknown) => {
          giveBack();
          failed(err);
        },
      );
      return;
    }
    const [sx, sy] = screenAt(e);
    const pick = (x: number, y: number) =>
      scene.current?.pick(x, y, cam.current.width, cam.current.height) ?? null;
    const kindOf = (id: string | null) => objects.find((o) => o.id === id)?.kind;
    let hit = pick(sx, sy);
    if (planning === "grid" && kindOf(hit) !== "block") {
      // A grid often starts on an element's corner, and a click there may fall just outside.
      const near = [-EDGE_REACH, 0, EDGE_REACH];
      hit =
        near
          .flatMap((dx) => near.map((dy) => pick(sx + dx, sy + dy)))
          .find((id) => kindOf(id) === "block") ?? hit;
    }
    const kind = kindOf(hit);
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
      refuse("Grid: click inside an element.");
      return;
    }
    const block = hit;
    const { choice } = usePlanning.getState();
    if (units !== null)
      sendPlaced(
        shellStore,
        PLACING_GRID,
        () => gridCommand(tools, newId(), block, snapped(at), units, snapOn, choice),
        (c) => run(c),
      ).catch(failed);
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
    snapPoint(p, targetsOf(objects, plotOutline, except, ppm), ppm, snapOn, inFeet).point;

  const named = (base: string) => freshName(base, namesOf(objects));

  const place = (at: Point) => {
    const id = newId();
    const o = optionsNow.current;
    if (tool === "box")
      void run(addBox(id, at, o, named("Box")), () => {
        choose(id);
      });
    else if (tool === "bubble")
      void run(addBubble(id, at, o.area, named("Bubble")), () => {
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
          if (units !== null)
            lastReading.current = formatQuantity(a.total, "length", units, "field");
        })
        .catch((e: unknown) => {
          s().setStatus(message(e));
        });
    }
  };

  /** The two ends of the line of a section or an elevation: one command. It looks to the left of it, as the arrows say. */
  const lineClick = (p: Point, kind: DrawnKind) => {
    if (cutStart === null) {
      setCutStart(p);
      s().setStatus("Click its end. It looks the way the arrows point.");
      return;
    }
    if (Math.hypot(p[0] - cutStart[0], p[1] - cutStart[1]) * ppm < DRAG_PX) return;
    const key = newId();
    const name = nextName(useViews.getState().list, kind);
    const start = cutStart;
    const armed = s().activeTool;
    void run(
      {
        name: "view.set",
        version: 1,
        args: { key, name, place: placeOf(kind, [start, p]), settings: {} },
      },
      () => {
        setCutStart(null);
        // The line is finished: a tool that waited takes its turn, else none is in hand.
        s().setWork(`plan${owner}`, null);
        if (s().activeTool === armed) s().stopTool();
        s().select(null);
        useViews.setState({ chosen: key });
        s().setStatus(`${name} is drawn. Open shows it; its ends can be moved.`);
      },
    );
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
      const c = freeClick(fresh(drawing), p, 10 / ppm);
      if (c.closed !== null) {
        const id = newId();
        sendCorners(
          c.closed,
          addFree(id, c.closed, optionsNow.current.floorHeight, named("Free shape")),
          id,
        );
      } else setDrawing(c.state);
      return;
    }
    if (tool === "measure") {
      measureClick(p);
      return;
    }
    if (tool === "section" || tool === "elevation") {
      lineClick(p, tool);
      return;
    }
    useViews.getState().choose(null);
    const [sx, sy] = screenAt(e);
    const hit = scene.current?.pick(sx, sy, cam.current.width, cam.current.height) ?? null;
    if (tool === "delete" && hit !== null) {
      s().use(control("concept.edit.select"));
      deleteIt(hit);
    } else if (tool === "promote" && hit !== null) {
      s().use(control("concept.edit.select"));
      void run(promote(hit), () => {
        choose(hit);
      });
    } else {
      const side =
        hit === null && newScreen && plotCorners !== null
          ? sideAt(
              plotCorners.map((q) => sp([q[0], q[1]])),
              [sx, sy],
              SIDE_REACH,
            )
          : null;
      if (side === null) choose(hit);
      else {
        const known = sideOf(useRules.getState().sides, side);
        s().choose("site", known === undefined ? "a side of the plot" : sideName(known), side);
      }
    }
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
      const found = objects.find((x) => x.id === hit);
      // A press on a locked element says that it is; it does not begin to move it.
      const held =
        found !== undefined && lockOf(useViews.getState().layers.locked, layerOf(found.kind));
      const o = held === undefined || held === false ? found : undefined;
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
    if (tool === "free" || tool === "measure" || tool === "section" || tool === "elevation")
      setHover(snapped(worldAt(e)));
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
      else if (drawing.points === sending.current) return;
      else if (tool === "free" && drawing.points.length >= 3) {
        const id = newId();
        sendCorners(
          drawing.points,
          addFree(id, drawing.points, optionsNow.current.floorHeight, named("Free shape")),
          id,
        );
      } else if (planning === "room" && roomShape === "outline" && drawing.points.length >= 3)
        placeOutline(drawing.points);
      else return;
    } else if (e.key === "Backspace" && (tool === "free" || planning === "room")) {
      setDrawing({ points: fresh(drawing).points.slice(0, -1) });
    } else if (
      (e.key === "Delete" || e.key === "Backspace") &&
      selection !== null &&
      onPlan(selection)
    ) {
      const id = selection;
      deleteIt(id);
    } else if (e.key === "Escape") {
      // Unfinished work goes to the shell, which asks before it is dropped (D-152 item 3).
      if (work !== null) return;
      if (measure.points.length > 0) setMeasure({ points: [] });
      else if (newScreen && s().activeTool !== null) s().stopTool();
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
  // The plot, or the side of it, whose Parameters are open (B0.24 point 12).
  const chosenLine =
    newScreen && selection === "site" && plotCorners !== null
      ? (plotSide === null
          ? [...plotCorners, ...plotCorners.slice(0, 1)]
          : [
              ...(sideOf(plotSides, plotSide)?.edges ?? [plotSide]),
              ((sideOf(plotSides, plotSide)?.edges.at(-1) ?? plotSide) + 1) % plotCorners.length,
            ].map((i) => plotCorners[i])
        ).flatMap((q) => (q === undefined ? [] : [sp([q[0], q[1]])]))
      : null;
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
  const side = useShell((s) => (s.narrow ? s.side : null));
  const shelf = useShell((s) => s.shelf);
  const [freeInsets, setFreeInsets] = useState<Insets | null>(null);
  useLayoutEffect(() => {
    const now = hasOptions && root.current !== null ? panelInsets(root.current) : null;
    setFreeInsets((was) =>
      now !== null && was !== null && now.left === was.left && now.right === was.right ? was : now,
    );
    // `selection`, `shelf`: on the new screen what is chosen opens Parameters at the right.
  }, [hasOptions, panels, screenState, side, c.width, selection, shelf]);
  // With room to spare the planning tools' options stand in one line above the drawing (D-171).
  const optionsInLine =
    freeInsets !== null && c.width - freeInsets.left - freeInsets.right >= OPTIONS_LINE;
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
  const grid = spacing * ppm;
  const marker = camera3d === null ? null : { at: eye(camera3d), target: camera3d.target };

  // What the annotations name: the elements shown and the rooms of their level, but not one
  // being dragged, nor the selected room, which shows its own.
  const elements = objects.filter(
    (o) =>
      o.kind !== "plot" &&
      o.answer !== undefined &&
      shapeOf(o.answer.parameters) !== null &&
      shown(o.kind) &&
      planShows?.above.includes(o.id) !== true &&
      o.id !== preview?.object,
  );
  const rooms = (
    planningOff || carry !== null
      ? []
      : shownRooms({ levels, spaces }, level, planShows?.rooms ?? null)
  ).filter((r) => r.id !== selection);

  return (
    <div
      ref={root}
      className={`plan${passive ? " is-passive" : ""}${following && mapShown ? "" : " is-ground"}`}
      data-plan
      data-tool={tool ?? "site"}
      data-shown={JSON.stringify(shownLayers)}
      {...(snapshot === null
        ? {}
        : { "data-hash": snapshot.hash, "data-revision": snapshot.revision })}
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
      <div
        className={`plan-map${mapShown ? "" : " is-hidden"}${layerFaint(layers, "map") ? " is-faint" : ""}`}
      >
        <SiteMap />
      </div>
      {gridShown && (
        <div
          className={`plan-grid${newScreen ? " is-reference" : ""}`}
          style={{
            backgroundSize: (newScreen ? [grid * 5, grid * 5, grid, grid] : [grid])
              .map((g) => `${String(g)}px ${String(g)}px`)
              .join(", "),
            backgroundPosition: `${String(origin[0])}px ${String(origin[1])}px`,
          }}
        />
      )}
      <canvas ref={canvas} className="plan-canvas" />
      {noGraphics && <NoGraphics what="plan" />}
      {!planningOff && (
        <div className="planning-host">
          {!newScreen && <PlanningData />}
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
          <RulesLayer sp={sp} moving={moving} selecting={tool === "select"} />
        </PanelBoundary>
      )}
      {newScreen && (
        <PanelBoundary
          code="web.canvas.ghost_failed"
          message="The ghost of the proposal stopped working."
          showError
        >
          <GhostShapes sp={sp} />
          <GhostWords place={(p) => sp([p[0], p[1]])} />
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
        {cutStart !== null && hover !== null && <Cut at={[sp(cutStart), sp(hover)]} chosen />}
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
      {newScreen && snapshot !== null && (
        <PanelBoundary
          code="web.canvas.labels_failed"
          message="The labels stopped working."
          showError
        >
          <SheetLayer
            sp={sp}
            ppm={ppm}
            rooms={layerFaint(layers, "rooms") ? [] : spaces.map((r) => r.id)}
            hidden={(item) =>
              item === preview?.object || (carry !== null && spaces.some((r) => r.id === item))
            }
          />
        </PanelBoundary>
      )}
      {annotated && snapshot !== null && (
        <PanelBoundary
          code="web.canvas.annotations_failed"
          message="The annotations stopped working."
          showError
        >
          <AnnotationLayer
            camera={{ ...c }}
            revision={snapshot.revision}
            elements={elements.map((o) => o.id)}
            rooms={rooms.map((r) => r.id)}
            plot={shown("plot")}
            envelope={!rulesOff && layerShown(layers, "envelope")}
          />
        </PanelBoundary>
      )}
      {chosenLine !== null && (
        <svg aria-hidden="true" className="plan-chosen">
          <polyline points={chosenLine.map((q) => q.join(",")).join(" ")} />
        </svg>
      )}
      <div className="plan-labels">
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
            <PlainButton
              key={h.id}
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
      {newScreen &&
        selected !== undefined &&
        preview === null &&
        planning === null &&
        (tool === null || tool === "select" || tool === "move") &&
        shown(selected.kind) && (
          <PanelBoundary
            code="web.canvas.sizes_failed"
            message="The sizes at the model stopped working."
            showError
          >
            <ModelSizes
              key={selected.id}
              object={selected}
              place={(p) => sp([p[0], p[1]])}
              solid={false}
            />
          </PanelBoundary>
        )}
      {newScreen && (
        <PanelBoundary
          code="web.views.lines_failed"
          message="The section lines stopped working."
          showError
        >
          <SectionLines
            sp={sp}
            world={worldAt}
            snapped={snapped}
            step={step ?? 0.1}
            free={tool === null || tool === "select" || tool === "move"}
          />
        </PanelBoundary>
      )}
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
          className={`plan-options planning-options${optionsInLine ? " is-line" : ""}`}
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
