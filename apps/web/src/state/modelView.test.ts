/**
 * B0.5 T18 to T20 (R10, R11): the model as the screens see it. After every change, the display
 * data, each object's answer and the site's figures are asked of the core, once, and handed to
 * the plan, the 3D view and the panels. Nothing is computed here.
 */
import { readFile } from "node:fs/promises";
import { expect, test } from "vitest";
import { loadCore } from "../core.js";
import { formatArea, setGrouping } from "../format.js";
import { testLink } from "../plot-entry/test-link.js";
import { linkedModelSource, ModelView, type ModelSnapshot } from "./modelView.js";

const wasm = new URL("../wasm/core_wasm_bg.wasm", import.meta.url);

const F2 = {
  name: "site.set_plot",
  version: 1,
  args: {
    outline: [
      [0, 0, 0],
      [30, 0, 0],
      [30, 40, 0],
      [0, 40, 0],
    ],
    edges: [{ role: "front" }, { role: "side" }, { role: "rear" }, { role: "side" }],
  },
};

const BOX = "0193b5000000700080000000000000c1";
const addBox = {
  name: "sketch.add",
  version: 1,
  args: {
    id: BOX,
    parent: "site",
    label: "Box",
    shape: {
      box: { centre: [15, 20], width: 12, depth: 20, rotation: 0, floors: 4, floor_height: 3 },
    },
  },
};

/** Waits until the view has a snapshot that passes `ready`. */
function next(view: ModelView, ready: (s: ModelSnapshot) => boolean): Promise<ModelSnapshot> {
  return new Promise((resolve) => {
    const check = () => {
      const s = view.current();
      if (s !== null && ready(s)) {
        stop();
        resolve(s);
      }
    };
    const stop = view.subscribe(check);
    check();
  });
}

test("after each change the screens get the core's display data, objects and figures", async () => {
  const core = await loadCore(await readFile(wasm));
  const { link } = testLink(core);
  await link.start();
  const view = new ModelView(linkedModelSource(link));
  const stop = view.start();

  const empty = await next(view, () => true);
  expect(empty.objects).toEqual([]);

  await link.apply(F2);
  await link.apply(addBox);
  const s = await next(view, (x) => x.objects.length === 2);
  // The plot first, then the box (tessellate's order).
  expect(s.objects.map((o) => [o.id, o.kind])).toEqual([
    ["site", "plot"],
    [BOX, "box"],
  ]);
  const box = s.objects[1];
  // 4 floors of 3 m: 12 m high, as the core's display index says.
  expect(box?.floors).toBe(4);
  expect(box?.height).toBe(12);
  // Its answer: 12 × 20 = 240 m².
  expect(box?.answer?.values.area).toBe(240);
  // Figures: plot 30 × 40 = 1200 m², footprint 240, built-up 960, coverage 0.2, ratio 0.8.
  expect(s.totals.plot_area).toBe(1200);
  expect(s.totals.footprint_area).toBeCloseTo(240, 6);
  expect(s.totals.built_up_area).toBe(960);
  expect(s.totals.ground_coverage).toBeCloseTo(0.2, 12);
  expect(s.totals.far_achieved).toBeCloseTo(0.8, 12);
  // The display arrays came across: the box has triangles and lines.
  expect(s.positions.length).toBeGreaterThan(0);
  expect(box?.triangles[1]).toBeGreaterThan(0);

  // Undo: the box is gone from what the screens get.
  await link.undo();
  const after = await next(view, (x) => x.objects.length === 1);
  expect(after.objects.map((o) => o.id)).toEqual(["site"]);
  stop();
});

test("the project's number format reaches the shared formatter (B0.5 review)", async () => {
  const core = await loadCore(await readFile(wasm));
  const { link } = testLink(core);
  await link.start();
  const view = new ModelView(linkedModelSource(link));
  const stop = view.start();
  try {
    await link.apply({
      name: "project.set_info",
      version: 1,
      args: { name: "Lakhs", units: "m", number_format: { decimals: 2, grouping: "indian" } },
    });
    await next(view, (s) => s.project?.number_format.grouping === "indian");
    expect(formatArea(1234567)).toBe("12,34,567.00 m²");
  } finally {
    stop();
    setGrouping("international");
    await link.close();
  }
});

test("V20 (B0.14 R21): moving one box of 200 asks the core about that box only", async () => {
  const core = await loadCore(await readFile(wasm));
  const { link } = testLink(core);
  await link.start();
  const asked: string[] = [];
  const source = linkedModelSource(link);
  const counted = {
    ...source,
    query: <T>(name: Parameters<typeof source.query>[0], args?: unknown) => {
      if (name === "object") asked.push((args as { id: string }).id);
      return source.query<T>(name, args);
    },
  };
  const view = new ModelView(counted);
  const stop = view.start();
  try {
    await link.apply(F2);
    // 200 boxes of 1 × 1 m, 20 across and 10 deep, 1.4 m apart, inside the 30 × 40 m plot.
    const ids: string[] = [];
    for (let n = 0; n < 200; n++) {
      const id = `0193b5000000700080000000${n.toString(16).padStart(8, "0")}`;
      ids.push(id);
      const centre = [1 + (n % 20) * 1.4, 1 + Math.floor(n / 20) * 1.4];
      await link.apply({
        name: "sketch.add",
        version: 1,
        args: {
          id,
          parent: "site",
          label: `Box ${String(n)}`,
          shape: { box: { centre, width: 1, depth: 1, rotation: 0, floors: 1, floor_height: 3 } },
        },
      });
    }
    const before = await next(view, (s) => s.objects.length === 201);
    await link.settled();
    await view.refresh();
    asked.length = 0;
    const moved = ids[7] as string;
    await link.apply({ name: "object.transform", version: 1, args: { id: moved, move: [0, 0.5] } });
    const after = await next(view, (s) => s.hash !== before.hash);
    console.log(
      `V20: object questions after one move: ${String(asked.length)} (limit 1, model of 200)`,
    );
    expect(asked).toEqual([moved]);
    const answer = (s: ModelSnapshot, id: string) => s.objects.find((o) => o.id === id)?.answer;
    expect(answer(after, moved)).not.toEqual(answer(before, moved));
    // An untouched box keeps the answer the core gave before.
    expect(answer(after, ids[8] as string)).toEqual(answer(before, ids[8] as string));
    expect(after.objects).toHaveLength(201);
  } finally {
    stop();
    await link.close();
  }
}, 120_000);

test("a model that went on and came back is a new picture: the screens ask again", async () => {
  // Pull request 218: an area on the plan was asked for while a change landed, and the change was
  // undone at once. The state was the one before, so the plan kept 125 m² for a box of 100 m².
  let changed: string[] | null = null;
  let tell = () => {};
  const index = JSON.stringify({ ok: { objects: [] } });
  const view = new ModelView({
    stateHash: () => Promise.resolve("same"),
    stateAndChanged: () => Promise.resolve({ hash: "same", changed }),
    display: () =>
      Promise.resolve({
        index,
        positions: new Float32Array(),
        indices: new Uint32Array(),
        lines: new Float32Array(),
      }),
    query: <T>() =>
      Promise.resolve({
        units: { length: "m", area: "m2" },
        number_format: { grouping: "indian" },
      } as T),
    subscribe: (listener) => {
      tell = listener;
      return () => {};
    },
  });
  const stop = view.start();
  const first = await next(view, () => true);
  changed = [BOX];
  tell();
  const second = await next(view, (s) => s !== first);
  expect(second.hash).toBe(first.hash);
  expect(second.revision).not.toBe(first.revision);
  // Nothing changed: no new picture.
  changed = [];
  await view.refresh();
  expect(view.current()).toBe(second);
  stop();
});
