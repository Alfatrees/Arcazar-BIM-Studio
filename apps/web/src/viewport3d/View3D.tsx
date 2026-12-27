/**
 * B0.5 T19: the 3D view in its own window: a perspective camera orbiting the site, shaded or
 * wireframe, with a view cube. It draws the core's display data as it is (R11); the same
 * snapshot as the plan, refreshed after each command.
 *
 * Mouse: with Orbit chosen a left drag turns, with Pan chosen it pans (B0.18 R49); a right drag
 * always turns and a middle drag always pans; the wheel zooms (plan 9.5).
 * Keyboard: arrows turn, or pan with Pan chosen; Shift and arrows do the other; + and − zoom.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
  WheelEvent as ReactWheelEvent,
} from "react";
import {
  AmbientLight,
  Box3,
  BufferGeometry,
  Float32BufferAttribute,
  DirectionalLight,
  DoubleSide,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Material,
} from "three";
import { SheetKey } from "../annotations/SheetLayer.js";
import { useSheet } from "../annotations/sheetStore.js";
import { GhostWords } from "../concept-canvas/Ghosts.js";
import { ModelSizes } from "../concept-canvas/ModelSizes.js";
import { gridBus } from "../concept-canvas/scaleBus.js";
import { gridStep } from "../concept-canvas/snap.js";
import { Button } from "../design/controls.js";
import { PanelBoundary } from "../panels/PanelBoundary.js";
import { usePlanning } from "../planning/store.js";
import { useLook } from "../views/look.js";
import { layerFaint, layerOf, layerShown } from "../shell/layers.js";
import { shellStore, useShell } from "../shell/useShell.js";
import { useSnapshot } from "../state/modelContext.js";
import { useUnits } from "../state/units.js";
import { cameraBus } from "./cameraBus.js";
import { useDrawnProposal } from "../state/proposal.js";
import { dropGhost, ghostLines, scaleGhosts } from "./ghosts3d.js";
import { useOverlays } from "./overlays.js";
import { AdaptiveResolution, AtNextDrawing } from "./resolution.js";
import {
  dolly,
  eye,
  FACE_VIEWS,
  frame,
  onScreen,
  pan,
  SOUTH_EAST,
  turn,
  type Orbit,
} from "./orbit.js";
import {
  batches,
  drawingBytes,
  objectAt,
  objectGeometry,
  reportOf,
  type Batch,
} from "./batches.js";
import { KIND_TOKEN, tokenColour, tokenNumber } from "./sceneData.js";
import {
  dropGrid,
  dropLabels,
  faceLabels,
  gridLines,
  labelMeshes,
  type Placed,
} from "./sheet3d.js";
import { NoGraphics } from "./NoGraphics.js";
import { ViewBox } from "./ViewBox.js";
import { ViewCube } from "./ViewCube.js";
import { addHook } from "../state/pageLink.js";
import "./view3d.css";

const FOV = 40;
const TURN_PER_PX = 0.4;
const KEY_TURN = 15;
const WHEEL_STEP = 1.0015;

/** Every object of one kind, drawn in one call (V19). */
interface Drawn {
  batch: Batch;
  group: Group;
  mesh: Mesh;
  lines: LineSegments;
}

/** Draws a material faint, or as it was made (B0.28 R11). */
function dim(m: Material, faint: boolean): void {
  const own = (m.userData.own ??= { opacity: m.opacity, transparent: m.transparent }) as {
    opacity: number;
    transparent: boolean;
  };
  m.opacity = own.opacity * (faint ? tokenNumber("--faint-strength") : 1);
  m.transparent = own.transparent || faint;
  m.needsUpdate = true;
}

export function View3D({ children }: { children?: ReactNode }) {
  const snapshot = useSnapshot();
  const { style, grid: gridShown, layers } = useLook("3d");
  const theme = useShell((s) => s.theme);
  const newScreen = useShell((s) => s.newScreen);
  const selection = useShell((s) => s.selection);
  const sized = snapshot?.objects.find((o) => o.id === selection);
  const fitCount = useShell((s) => s.fits["3d"]);
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const three = useRef<{
    renderer: WebGLRenderer;
    scene: Scene;
    camera: PerspectiveCamera;
    model: Group;
    frame: number;
    resolution: AdaptiveResolution;
    ratio: AtNextDrawing;
  } | null>(null);
  const drawn = useRef<Drawn[]>([]);
  /** The selected object's lines, drawn over its batch in the selection colour. */
  const chosen = useRef<LineSegments | null>(null);
  /** Lines other modules ask for, such as the rule sheet's envelope (B0.6 module J). */
  const overlays = useOverlays((s) => s.overlays);
  const proposal = useDrawnProposal();
  const overlaid = useRef<LineSegments[]>([]);
  /** The text of the drawing, and the reference grid, on the new screen (B0.24 point 13). */
  const { answer: ofPlan, three: ownText, face } = useSheet();
  const answer = ownText ?? ofPlan;
  const spaces = usePlanning((s) => s.spaces);
  const labels = useRef<Placed[]>([]);
  const inFeet = useUnits()?.system === "imperial";
  const [orbit, setOrbit] = useState<Orbit>({
    target: [15, 20, 0],
    ...SOUTH_EAST,
    distance: 80,
  });
  const orbitRef = useRef(orbit);
  orbitRef.current = orbit;
  const framed = useRef(false);
  /** The middle of the box enclosing everything drawn: the cube judges its face from here. */
  const [centre, setCentre] = useState<[number, number, number] | undefined>(undefined);
  const drag = useRef<{ id: number; last: [number, number]; pan: boolean } | null>(null);
  /** What a left drag and the arrow keys do: turn about the target, or move sideways. */
  const [mode, setMode] = useState<"orbit" | "pan">("orbit");

  const render = useCallback(() => {
    const t = three.current;
    if (t === null || t.frame !== 0) return;
    t.frame = requestAnimationFrame((time) => {
      t.frame = 0;
      t.resolution.drawing();
      t.ratio.apply();
      scaleGhosts(t.scene.children, orbitRef.current.distance);
      t.renderer.render(t.scene, t.camera);
      t.resolution.drawn(time);
    });
  }, []);

  const [noGraphics, setNoGraphics] = useState(false);
  // The renderer, scene and lights, made once.
  useEffect(() => {
    const c = canvas.current;
    if (c === null) return;
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ canvas: c, antialias: true, alpha: true });
    } catch {
      // No 3D graphics in this browser: the window says so (B0.5 T26).
      setNoGraphics(true);
      return;
    }
    // The shaders are the library's own: asking the card about each for errors stops the page
    // until it has made it (B0.28 R15).
    renderer.debug.checkShaderErrors = false;
    renderer.setClearAlpha(0);
    const scene = new Scene();
    const camera = new PerspectiveCamera(FOV, 1, 0.5, 50_000);
    camera.up.set(0, 0, 1);
    const sun = new DirectionalLight(0xffffff, 2.2);
    sun.position.set(-0.4, -0.7, 1);
    scene.add(new AmbientLight(0xffffff, 1.1), sun);
    const model = new Group();
    scene.add(model);
    const ratio = new AtNextDrawing(renderer);
    const resolution = new AdaptiveResolution(ratio, () => {
      ratio.apply();
      renderer.render(scene, camera);
    });
    three.current = { renderer, scene, camera, model, frame: 0, resolution, ratio };
    return () => {
      cancelAnimationFrame(three.current?.frame ?? 0);
      resolution.dispose();
      renderer.dispose();
      three.current = null;
      cameraBus.set(null);
    };
  }, []);

  useEffect(() => {
    const el = root.current;
    if (el === null) return;
    const observe = new ResizeObserver(() => {
      const t = three.current;
      const { width, height } = el.getBoundingClientRect();
      if (t === null || width === 0 || height === 0) return;
      setSize([width, height]);
      t.renderer.setSize(width, height, false);
      t.camera.aspect = width / height;
      t.camera.updateProjectionMatrix();
      render();
    });
    observe.observe(el);
    return () => {
      observe.disconnect();
    };
  }, [render]);

  // The model, after each change, in the window's visual style and the theme's colours.
  useEffect(() => {
    const t = three.current;
    if (t === null || snapshot === null) return;
    for (const d of drawn.current) {
      d.batch.fill.dispose();
      d.batch.lines.dispose();
      (d.mesh.material as Material).dispose();
      (d.lines.material as Material).dispose();
    }
    drawn.current = [];
    t.model.clear();
    const wire = style === "wireframe";
    for (const g of batches(snapshot)) {
      const colour = tokenColour(KIND_TOKEN[g.kind] ?? "--box");
      const flat = g.kind === "plot" || g.kind === "bubble";
      const fill =
        wire || flat
          ? new MeshBasicMaterial({
              color: colour,
              transparent: true,
              opacity: tokenNumber(wire ? "--wire-fill" : "--plan-plot-fill"),
              depthWrite: false,
              side: DoubleSide,
            })
          : new MeshLambertMaterial({ color: colour, flatShading: true, side: DoubleSide });
      const mesh = new Mesh(g.fill, fill);
      const edge = wire ? tokenColour("--edge") : flat ? colour : tokenColour("--floor-line");
      const lines = new LineSegments(g.lines, new LineBasicMaterial({ color: edge }));
      const group = new Group();
      group.add(mesh, lines);
      t.model.add(group);
      drawn.current.push({ batch: g, group, mesh, lines });
    }
    const all = new Box3().setFromObject(t.model);
    const mid = all.isEmpty() ? undefined : all.getCenter(new Vector3());
    setCentre(mid === undefined ? undefined : [mid.x, mid.y, mid.z]);
    if (!framed.current && snapshot.objects.some((o) => o.kind === "plot")) {
      framed.current = true;
      const b = new Box3().setFromObject(t.model);
      const room = roomBesideCube(root.current);
      setOrbit((o) =>
        frame(o, [b.min.x, b.min.y, b.min.z], [b.max.x, b.max.y, Math.max(b.max.z, 3)], FOV, room),
      );
    }
    render();
  }, [snapshot, style, theme, render]);

  // Layers and selection: display only.
  useEffect(() => {
    const t = three.current;
    for (const d of drawn.current) {
      const layer = layerOf(d.batch.kind);
      d.group.visible = layerShown(layers, layer);
      dim(d.mesh.material as Material, layerFaint(layers, layer));
      dim(d.lines.material as Material, layerFaint(layers, layer));
    }
    if (chosen.current !== null) {
      chosen.current.geometry.dispose();
      (chosen.current.material as Material).dispose();
      chosen.current.removeFromParent();
      chosen.current = null;
    }
    const one =
      snapshot === null || selection === null ? undefined : objectGeometry(snapshot, selection);
    if (t !== null && one !== undefined && layerShown(layers, layerOf(one.kind))) {
      one.fill.dispose();
      chosen.current = new LineSegments(
        one.lines,
        new LineBasicMaterial({ color: tokenColour("--sel") }),
      );
      t.model.add(chosen.current);
    }
    render();
  }, [layers, selection, snapshot, style, theme, render]);

  useEffect(() => {
    const t = three.current;
    for (const l of overlaid.current) {
      l.geometry.dispose();
      (l.material as Material).dispose();
      l.removeFromParent();
    }
    overlaid.current = [];
    if (t === null) return;
    for (const [name, o] of Object.entries(overlays)) {
      if (!layerShown(layers, o.layer)) continue;
      // Each loop as segments from each point to the next, closing on the first.
      const points = o.loops.flatMap((loop) =>
        loop.flatMap((p, i) => [...p, ...(loop[(i + 1) % loop.length] ?? p)]),
      );
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new Float32BufferAttribute(points, 3));
      const lines = new LineSegments(
        geometry,
        new LineBasicMaterial({ color: tokenColour(o.colour) }),
      );
      dim(lines.material, layerFaint(layers, o.layer));
      lines.name = name;
      t.scene.add(lines);
      overlaid.current.push(lines);
    }
    render();
  }, [overlays, layers, theme, render]);

  // The proposal of the agents, over the model: seen through it, each change in a line of its own.
  useEffect(() => {
    const t = three.current;
    if (t === null || !newScreen || proposal === null) return;
    const lines = proposal.difference.changes.map((c) => ghostLines(c));
    if (lines.length === 0) return;
    t.scene.add(...lines);
    // Told from the scene itself, so that a ghost that is not drawn is not said to be.
    const tell = () => {
      const held = t.scene.children.flatMap((o) => (o.userData.ghost as string | undefined) ?? []);
      if (held.length === 0) root.current?.removeAttribute("data-ghosts");
      else root.current?.setAttribute("data-ghosts", held.join(" "));
    };
    tell();
    render();
    return () => {
      for (const l of lines) dropGhost(l);
      tell();
      render();
    };
  }, [proposal, newScreen, theme, render]);

  useEffect(() => {
    const t = three.current;
    dropLabels(labels.current);
    labels.current = [];
    if (t === null || !newScreen || answer === null || face === null) return;
    const css = getComputedStyle(document.documentElement);
    const colour = (name: string) => css.getPropertyValue(name).trim();
    labels.current = labelMeshes(
      answer.labels,
      face,
      { text: colour("--text"), ground: colour("--win") },
      (item) => spaces.find((r) => r.id === item)?.elevation ?? 0,
    );
    if (labels.current.length > 0) t.scene.add(...labels.current.map((l) => l.mesh));
    render();
  }, [answer, face, spaces, newScreen, theme, render]);

  // The grid is as dense as in the plan where the camera looks, but at least twice as wide apart:
  // seen at an angle its lines come together.
  const [[wide, high], setSize] = useState<[number, number]>([1, 1]);
  const spacing = gridStep(high / (4 * orbit.distance * Math.tan((FOV * Math.PI) / 360)), inFeet);
  const about = orbit.target.slice(0, 2).map((v) => Math.round(v / (5 * spacing)) * 5 * spacing);
  const [aboutX = 0, aboutY = 0] = about;
  useEffect(() => {
    const t = three.current;
    if (t === null || !newScreen || !gridShown) return;
    const grid = gridLines(
      spacing,
      [aboutX, aboutY],
      tokenColour("--grid"),
      tokenColour("--grid-strong"),
    );
    t.scene.add(grid);
    gridBus["3d"].set(spacing);
    render();
    return () => {
      dropGrid(grid);
      gridBus["3d"].set(null);
    };
  }, [spacing, aboutX, aboutY, newScreen, gridShown, theme, render]);

  // The camera follows the orbit; the plan's marker follows the camera.
  useEffect(() => {
    const t = three.current;
    if (t === null) return;
    const [x, y, z] = eye(orbit);
    t.camera.position.set(x, y, z);
    if (Math.abs(orbit.elevation) > 89.99) {
      const a = (orbit.azimuth * Math.PI) / 180;
      t.camera.up.set(-Math.sin(a), -Math.cos(a), 0);
    } else t.camera.up.set(0, 0, 1);
    t.camera.lookAt(new Vector3(...orbit.target));
    cameraBus.set(orbit);
    render();
  }, [orbit, render]);
  // After the camera has moved: the labels face it.
  useEffect(() => {
    const t = three.current;
    if (t === null || labels.current.length === 0) return;
    t.camera.updateMatrixWorld();
    const right = new Vector3().setFromMatrixColumn(t.camera.matrixWorld, 0);
    faceLabels(labels.current, t.camera, right, high);
    render();
  }, [orbit, answer, face, spaces, newScreen, theme, high, render]);

  const fitModel = useCallback(() => {
    const t = three.current;
    if (t === null) return;
    const b = new Box3().setFromObject(t.model);
    if (b.isEmpty()) return;
    const room = roomBesideCube(root.current);
    setOrbit((o) => frame(o, [b.min.x, b.min.y, b.min.z], [b.max.x, b.max.y, b.max.z], FOV, room));
  }, []);
  // The new screen's foot comes closer or goes further (B0.24 R16).
  const asked = useShell((s) => s.zooms["3d"]);
  const zoomed = useRef(asked.count);
  useEffect(() => {
    if (zoomed.current === asked.count) return;
    zoomed.current = asked.count;
    setOrbit((o) => dolly(o, 1 / asked.factor));
  }, [asked]);

  // Chosen in the list of views, before or after the 3D view opened (B0.28 R1).
  const wanted = useShell((s) => s.look);
  const lookedAt = useRef(0);
  useEffect(() => {
    if (lookedAt.current === wanted.count) return;
    lookedAt.current = wanted.count;
    const side = wanted.from === "opening" ? SOUTH_EAST : FACE_VIEWS[wanted.from];
    setOrbit((o) => ({ ...o, elevation: side.elevation, azimuth: side.azimuth ?? o.azimuth }));
  }, [wanted]);

  const fits = useRef(fitCount);
  useEffect(() => {
    if (fits.current === fitCount) return;
    fits.current = fitCount;
    fitModel();
  }, [fitCount, fitModel]);

  // The test hooks (check V9): the scene's own geometry, and the camera.
  useEffect(
    () =>
      addHook("view3d", {
        objects: () =>
          drawn.current.flatMap((d) =>
            d.batch.ids.map((id) => ({ id, kind: d.batch.kind, ...reportOf(d.batch, id) })),
          ),
        objectCount: () => drawn.current.reduce((n, d) => n + d.batch.ids.length, 0),
        drawingBytes: () =>
          drawingBytes(drawn.current.flatMap((d) => [d.batch.fill, d.batch.lines])),
        labels: () =>
          labels.current.map((l) => ({
            item: l.item,
            words: l.words,
            height: l.height,
            turn: l.mesh.rotation.z,
            at: l.mesh.position.toArray(),
            size: [l.mesh.geometry.parameters.width, l.mesh.geometry.parameters.height],
            seen: l.mesh.visible,
          })),
        camera: () => ({
          azimuth: orbitRef.current.azimuth,
          elevation: orbitRef.current.elevation,
          distance: orbitRef.current.distance,
          target: [...orbitRef.current.target],
          fov: FOV,
        }),
      }),
    [],
  );

  const pick = (e: ReactPointerEvent) => {
    const t = three.current;
    const r = root.current?.getBoundingClientRect();
    if (t === null || r === undefined) return;
    const ray = new Raycaster();
    ray.setFromCamera(
      new Vector2(
        ((e.clientX - r.left) / r.width) * 2 - 1,
        1 - ((e.clientY - r.top) / r.height) * 2,
      ),
      t.camera,
    );
    const meshes = drawn.current
      .filter((d) => d.batch.kind !== "plot" && d.group.visible)
      .map((d) => d.mesh);
    const hit = ray.intersectObjects(meshes, false)[0];
    const batch = drawn.current.find((d) => d.mesh === hit?.object)?.batch;
    const id =
      hit === undefined || batch === undefined ? undefined : objectAt(batch, hit.faceIndex ?? -1);
    shellStore.getState().select(id ?? null);
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    root.current?.focus();
    drag.current = {
      id: e.pointerId,
      last: [e.clientX, e.clientY],
      pan: e.button === 1 || (e.button === 0 && mode === "pan"),
    };
    root.current?.setPointerCapture(e.pointerId);
    e.preventDefault();
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (d === null || d.id !== e.pointerId) return;
    const dx = e.clientX - d.last[0];
    const dy = e.clientY - d.last[1];
    d.last = [e.clientX, e.clientY];
    if (d.pan) {
      const h = root.current?.clientHeight ?? 1;
      const perPx = (2 * orbitRef.current.distance * Math.tan((FOV * Math.PI) / 360)) / h;
      setOrbit((o) => pan(o, -dx * perPx, dy * perPx));
    } else setOrbit((o) => turn(o, -dx * TURN_PER_PX, dy * TURN_PER_PX));
    (d as { moved?: boolean }).moved = true;
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current as { id: number; moved?: boolean } | null;
    drag.current = null;
    if (d !== null && d.moved !== true && e.button === 0) pick(e);
  };
  const onWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    setOrbit((o) => dolly(o, WHEEL_STEP ** e.deltaY));
  };
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const keys: Record<string, [number, number]> = {
      ArrowLeft: [KEY_TURN, 0],
      ArrowRight: [-KEY_TURN, 0],
      ArrowUp: [0, KEY_TURN],
      ArrowDown: [0, -KEY_TURN],
    };
    const k = keys[e.key];
    if (k !== undefined) {
      const by = orbitRef.current.distance * 0.05;
      const panning = mode === "pan" ? !e.shiftKey : e.shiftKey;
      setOrbit((o) =>
        panning ? pan(o, (-k[0] / KEY_TURN) * by, (k[1] / KEY_TURN) * by) : turn(o, k[0], k[1]),
      );
    } else if (e.key === "+" || e.key === "=") setOrbit((o) => dolly(o, 0.8));
    else if (e.key === "-") setOrbit((o) => dolly(o, 1.25));
    else return;
    e.preventDefault();
  };

  const look = (azimuth: number, elevation: number) => {
    setOrbit((o) => ({ ...o, azimuth, elevation }));
  };
  const shown =
    snapshot === null
      ? []
      : [
          ...new Set(
            snapshot.objects
              .filter((o) => layerShown(layers, layerOf(o.kind)))
              .map((o) => layerOf(o.kind)),
          ),
        ].sort();

  return (
    <div
      ref={root}
      className="view3d"
      data-view3d
      data-style={style}
      data-shown={JSON.stringify(shown)}
      data-overlays={Object.entries(overlays)
        .filter(([, o]) => layerShown(layers, o.layer))
        .map(([name]) => name)
        .join(" ")}
      {...(selection === null ? {} : { "data-selected": selection })}
      {...(snapshot === null ? {} : { "data-ready": "" })}
      tabIndex={0}
      role="application"
      aria-label="3D view: drag to turn, or to pan with Pan chosen; middle drag pans; wheel zooms"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        drag.current = null;
      }}
      onContextMenu={(e) => {
        e.preventDefault();
      }}
      onWheel={onWheel}
      onKeyDown={onKeyDown}
    >
      <canvas ref={canvas} className="view3d-canvas" />
      {noGraphics && <NoGraphics what="3D view" />}
      {newScreen && <SheetKey />}
      {newScreen && children}
      {newScreen && sized !== undefined && layerShown(layers, layerOf(sized.kind)) && (
        <PanelBoundary
          code="web.view3d.sizes_failed"
          message="The sizes at the model stopped working."
          showError
        >
          <ModelSizes
            key={sized.id}
            object={sized}
            place={(p) => onScreen(orbit, p, [wide, high], FOV)}
            solid
          />
        </PanelBoundary>
      )}
      {newScreen && (
        <PanelBoundary
          code="web.view3d.ghost_failed"
          message="The ghost of the proposal stopped working."
          showError
        >
          <GhostWords place={(p) => onScreen(orbit, p, [wide, high], FOV)} />
        </PanelBoundary>
      )}
      {newScreen ? (
        <ViewBox orbit={orbit} centre={centre} onChoose={look} />
      ) : (
        <ViewCube orbit={orbit} centre={centre} onChoose={look} />
      )}
      <div
        className="view3d-modes"
        role="group"
        aria-label="Drag mode"
        onPointerDown={(e) => {
          e.stopPropagation();
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
        }}
      >
        {(["orbit", "pan"] as const).map((m) => (
          <Button
            key={m}
            tone="quiet"
            label={m === "orbit" ? "Orbit" : "Pan"}
            pressed={mode === m}
            onClick={() => {
              setMode(m);
            }}
          >
            {m === "orbit" ? "Orbit" : "Pan"}
          </Button>
        ))}
      </div>
    </div>
  );
}

/**
 * How much of the window's half-height, from its centre, a fitted drawing may fill so that its
 * enclosing square stays clear of the view cube (B0.18 R42): the room to the cube's left edge or
 * above its foot, whichever is larger, over the half-height. 1 when there is no cube.
 */
function roomBesideCube(el: HTMLElement | null): number {
  const cube = el?.querySelector(".view-cube, .view-box");
  if (el === null || cube === null || cube === undefined) return 1;
  const w = el.getBoundingClientRect();
  const c = cube.getBoundingClientRect();
  const half = w.height / 2;
  if (half <= 0) return 1;
  const room = Math.max(c.left - (w.left + w.width / 2), w.top + half - c.bottom) / half;
  return Math.min(1, Math.max(0.1, room));
}
