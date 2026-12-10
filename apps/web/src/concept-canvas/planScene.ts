/**
 * B0.5 T17: the plan drawn by Three.js with a flat camera looking down, north up. The core's
 * display data is drawn as it is; a gesture's preview only sets an object's screen transform.
 *
 * Each object's triangles (top, bottom and sides of an extruded shape) all fall on its
 * footprint seen from above; a stencil mark lets each pixel of an object blend once, so a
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
import { KIND_TOKEN, objectGeometries, tokenColour, tokenNumber } from "../viewport3d/sceneData.js";
import type { PlanCamera } from "./camera.js";
import type { Affine } from "./gestures.js";

interface Drawn {
  kind: string;
  group: Group;
  mesh: Mesh;
  lines: LineSegments;
}

export class PlanScene {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, -10_000, 10_000);
  private readonly drawn = new Map<string, Drawn>();
  private frame = 0;
  private wire = false;
  private shown: (id: string, kind: string) => boolean = () => true;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, stencil: true });
    this.renderer.setPixelRatio(window.devicePixelRatio);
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
    this.wire = wire;
    for (const d of this.drawn.values()) {
      d.mesh.geometry.dispose();
      d.lines.geometry.dispose();
      (d.mesh.material as MeshBasicMaterial).dispose();
      (d.lines.material as LineBasicMaterial).dispose();
    }
    this.drawn.clear();
    this.scene.clear();
    objectGeometries(s).forEach((g, i) => {
      const colour = tokenColour(KIND_TOKEN[g.kind] ?? "--box");
      const plot = g.kind === "plot";
      const fill = new MeshBasicMaterial({
        color: colour,
        transparent: true,
        opacity: tokenNumber(plot ? "--plan-plot-fill" : wire ? "--wire-fill" : "--plan-fill"),
        depthTest: false,
        depthWrite: false,
        stencilWrite: true,
        stencilRef: (i % 255) + 1,
        stencilFunc: NotEqualStencilFunc,
        stencilZPass: ReplaceStencilOp,
      });
      const mesh = new Mesh(g.fill, fill);
      mesh.userData.id = g.id;
      const edge = plot ? tokenColour("--plot") : wire ? tokenColour("--edge") : colour;
      const lineMaterial =
        plot || g.kind === "bubble"
          ? new LineDashedMaterial({ color: edge, dashSize: 1, gapSize: 0.6, depthTest: false })
          : new LineBasicMaterial({ color: edge, depthTest: false });
      const lines = new LineSegments(g.lines, lineMaterial);
      if (lineMaterial instanceof LineDashedMaterial) lines.computeLineDistances();
      const group = new Group();
      group.matrixAutoUpdate = false;
      group.add(mesh, lines);
      group.renderOrder = i;
      this.scene.add(group);
      this.drawn.set(g.id, { kind: g.kind, group, mesh, lines });
    });
    this.applyShown();
  }

  /** Which objects the Layers panel lets the plan draw. */
  setShown(shown: (id: string, kind: string) => boolean): void {
    this.shown = shown;
    this.applyShown();
  }

  private applyShown() {
    for (const [id, d] of this.drawn) d.group.visible = this.shown(id, d.kind);
    this.request();
  }

  /** A gesture's preview: the object drawn through an affine map, or hidden; null resets. */
  setPreview(id: string | null, affine: Affine | null, hide = false): void {
    for (const [key, d] of this.drawn) {
      const m = new Matrix4();
      if (key === id && affine !== null) {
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
      d.group.visible = this.shown(key, d.kind) && !(key === id && hide);
    }
    this.request();
  }

  /** The object under a screen point, plot excepted; the highest first. */
  pick(x: number, y: number, width: number, height: number): string | null {
    const ray = new Raycaster();
    ray.setFromCamera(new Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), this.camera);
    const meshes = [...this.drawn.values()]
      .filter((d) => d.kind !== "plot" && d.group.visible)
      .map((d) => d.mesh);
    this.scene.updateMatrixWorld();
    const hit = ray.intersectObjects(meshes, false)[0];
    return hit === undefined ? null : (hit.object.userData.id as string);
  }

  get wireframe(): boolean {
    return this.wire;
  }

  /** Draws at the next frame; several requests in one frame draw once. */
  request(): void {
    if (this.frame !== 0) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.renderer.render(this.scene, this.camera);
    });
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.renderer.dispose();
  }
}
