/**
 * B0.5 T17: the plan drawn by Three.js with a flat camera looking down, north up. The core's
 * display data is drawn as it is; a gesture's preview only sets an object's screen transform.
 *
 * Every object of a kind is drawn in one call (`batches`, V10): a drag among hundreds of boxes
 * then costs a handful of draw calls a frame, not hundreds. The object being dragged is taken
 * out of its batch while the drag lasts and drawn on its own, through the preview's transform.
 *
 * Each object's triangles (top, bottom and sides of an extruded shape) all fall on its
 * footprint seen from above; a stencil mark lets each pixel of a batch blend once, so a
 * translucent fill reads evenly.
 */
import {
  Group,
  LineBasicMaterial,
  LineDashedMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  NotEqualStencilFunc,
  OrthographicCamera,
  Raycaster,
  ReplaceStencilOp,
  Scene,
  Vector2,
  WebGLRenderer,
} from "three";
import type { ModelSnapshot } from "../state/modelView.js";
import {
  batches,
  drawingBytes,
  objectAt,
  objectGeometry,
  positionsOf,
  type Batch,
} from "../viewport3d/batches.js";
import { AdaptiveResolution, AtNextDrawing } from "../viewport3d/resolution.js";
import { KIND_TOKEN, tokenColour, tokenNumber } from "../viewport3d/sceneData.js";
import type { PlanCamera } from "./camera.js";
import type { Affine } from "./gestures.js";

/** How an object is drawn: as it is, faint, or not at all. */
export type Shown = "shown" | "faint" | "hidden";

interface Drawn {
  kind: string;
  /** The batch's objects; the dragged object alone has none. */
  batch: Batch | null;
  id: string;
  group: Group;
  mesh: Mesh;
  lines: LineSegments;
}

/** The stencil mark of the dragged object, apart from every batch's. */
const DRAGGED_STENCIL = 255;

export class PlanScene {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, -10_000, 10_000);
  private drawn: Drawn[] = [];
  private snapshot: ModelSnapshot | null = null;
  private frame = 0;
  private readonly resolution: AdaptiveResolution;
  private readonly ratio: AtNextDrawing;
  private wire = false;
  private previewed: string | null = null;
  private retired: Drawn[] = [];
  private state: (id: string, kind: string) => Shown = () => "shown";
  /** Which objects are faint or hidden, as the batches now split them. */
  private split = "";

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, stencil: true });
    this.ratio = new AtNextDrawing(this.renderer);
    this.resolution = new AdaptiveResolution(this.ratio, () => {
      this.ratio.apply();
      this.renderer.render(this.scene, this.camera);
    });
    // The shaders are the library's own: asking the card about each for errors stops the page
    // until it has made it (B0.28 R15).
    this.renderer.debug.checkShaderErrors = false;
    this.renderer.setClearAlpha(0);
    this.camera.position.set(0, 0, 5000);
  }

  setSize(width: number, height: number): void {
    this.renderer.setSize(width, height, false);
    this.request();
  }

  setCamera(c: PlanCamera): void {
    const hw = c.width / (2 * c.ppm);
    const hh = c.height / (2 * c.ppm);
    this.camera.left = c.cx - hw;
    this.camera.right = c.cx + hw;
    this.camera.top = c.cy + hh;
    this.camera.bottom = c.cy - hh;
    this.camera.updateProjectionMatrix();
    this.request();
  }

  /** Draws a new snapshot of the model, in the theme's colours. */
  setModel(s: ModelSnapshot, wire: boolean): void {
    this.snapshot = s;
    this.wire = wire;
    this.build();
  }

  /** Makes the scene from the snapshot: one batch per kind, and the dragged object apart. */
  private build(): void {
    // What was drawn is let go only after the new scene has been drawn once: the graphics
    // library would otherwise drop the compiled shaders the new materials share, and compile
    // them again at the start of every drag (a long task, V10).
    this.retired.push(...this.drawn);
    this.drawn = [];
    this.scene.clear();
    const s = this.snapshot;
    if (s === null) return;
    this.split = this.splitNow();
    const apart = this.previewed === null ? new Set<string>() : new Set([this.previewed]);
    batches(s, apart, this.state).forEach((b, i) => {
      this.add(b.kind, b.ids[0] ?? "", b, b.fill, b.lines, i + 1, i);
    });
    const one = this.previewed === null ? undefined : objectGeometry(s, this.previewed);
    if (one !== undefined) {
      this.add(one.kind, one.id, null, one.fill, one.lines, DRAGGED_STENCIL, this.drawn.length);
    }
    this.applyShown();
  }

  private add(
    kind: string,
    id: string,
    batch: Batch | null,
    fillGeometry: Mesh["geometry"],
    lineGeometry: LineSegments["geometry"],
    stencil: number,
    order: number,
  ): void {
    const colour = tokenColour(KIND_TOKEN[kind] ?? "--box");
    const plot = kind === "plot";
    const wire = this.wire;
    const strength = this.state(id, kind) === "faint" ? tokenNumber("--faint-strength") : 1;
    const fill = new MeshBasicMaterial({
      color: colour,
      transparent: true,
      opacity:
        strength * tokenNumber(plot ? "--plan-plot-fill" : wire ? "--wire-fill" : "--plan-fill"),
      depthTest: false,
      depthWrite: false,
      stencilWrite: true,
      stencilRef: stencil,
      stencilFunc: NotEqualStencilFunc,
      stencilZPass: ReplaceStencilOp,
    });
    const mesh = new Mesh(fillGeometry, fill);
    const edge = plot ? tokenColour("--plot") : wire ? tokenColour("--edge") : colour;
    const lineMaterial =
      plot || kind === "bubble"
        ? new LineDashedMaterial({ color: edge, dashSize: 1, gapSize: 0.6, depthTest: false })
        : new LineBasicMaterial({ color: edge, depthTest: false });
    lineMaterial.transparent = strength < 1;
    lineMaterial.opacity = strength;
    const lines = new LineSegments(lineGeometry, lineMaterial);
    if (lineMaterial instanceof LineDashedMaterial) lines.computeLineDistances();
    const group = new Group();
    group.matrixAutoUpdate = false;
    group.add(mesh, lines);
    group.renderOrder = order;
    this.scene.add(group);
    this.drawn.push({ kind, batch, id, group, mesh, lines });
  }

  /** Which objects the layers and the cut of the plan let it draw, and which faint. */
  setShown(state: (id: string, kind: string) => Shown): void {
    this.state = state;
    const split = this.splitNow();
    if (split === this.split) this.applyShown();
    else this.build();
  }

  private splitNow(): string {
    const all = this.snapshot?.objects ?? [];
    return all
      .map((o) => [o.id, this.state(o.id, o.kind)])
      .filter(([, state]) => state !== "shown")
      .join(";");
  }

  private applyShown() {
    for (const d of this.drawn) d.group.visible = this.state(d.id, d.kind) !== "hidden";
    this.request();
  }

  /** A gesture's preview: the object drawn through an affine map, or hidden; null resets. */
  setPreview(id: string | null, affine: Affine | null, hide = false): void {
    if (id !== this.previewed) {
      // A drag starts or ends: the object leaves its batch, or goes back into it.
      this.previewed = id;
      this.build();
    }
    const d = this.drawn.find((x) => x.batch === null);
    if (d === undefined) {
      this.request();
      return;
    }
    const m = new Matrix4();
    if (affine !== null) {
      m.set(
        affine.a,
        affine.c,
        0,
        affine.e,
        affine.b,
        affine.d,
        0,
        affine.f,
        0,
        0,
        1,
        0,
        0,
        0,
        0,
        1,
      );
    }
    d.group.matrix.copy(m);
    d.group.matrixWorldNeedsUpdate = true;
    d.group.visible = this.state(d.id, d.kind) !== "hidden" && !hide;
    this.request();
  }

  /** The object under a screen point, plot excepted; the highest first. */
  pick(x: number, y: number, width: number, height: number): string | null {
    const ray = new Raycaster();
    ray.setFromCamera(new Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), this.camera);
    const meshes = this.drawn
      .filter((d) => d.kind !== "plot" && d.group.visible)
      .map((d) => d.mesh);
    this.scene.updateMatrixWorld();
    const hit = ray.intersectObjects(meshes, false)[0];
    if (hit === undefined) return null;
    const d = this.drawn.find((x) => x.mesh === hit.object);
    if (d === undefined) return null;
    if (d.batch === null) return d.id;
    return objectAt(d.batch, hit.faceIndex ?? -1) ?? null;
  }

  /** Bytes of drawing data the scene gave the graphics library. */
  drawingBytes(): number {
    return drawingBytes(this.drawn.flatMap((d) => [d.mesh.geometry, d.lines.geometry]));
  }

  get wireframe(): boolean {
    return this.wire;
  }

  /** Draws at the next frame; several requests in one frame draw once. */
  request(): void {
    if (this.frame !== 0) return;
    this.frame = requestAnimationFrame((time) => {
      this.frame = 0;
      this.resolution.drawing();
      this.ratio.apply();
      this.renderer.render(this.scene, this.camera);
      this.resolution.drawn(time);
      this.release();
    });
  }

  /** Lets go of what the scene no longer draws. The snapshot's shared positions stay with the
   * graphics card while the scene still draws from them. */
  private release(): void {
    const kept = this.snapshot === null ? null : positionsOf(this.snapshot);
    for (const d of this.retired) {
      for (const g of [d.mesh.geometry, d.lines.geometry]) {
        if (g.getAttribute("position") === kept) g.deleteAttribute("position");
        g.dispose();
      }
      (d.mesh.material as MeshBasicMaterial).dispose();
      (d.lines.material as LineBasicMaterial).dispose();
    }
    this.retired = [];
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.resolution.dispose();
    this.retired.push(...this.drawn);
    this.snapshot = null;
    this.release();
    this.renderer.dispose();
  }
}
