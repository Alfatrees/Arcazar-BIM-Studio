/**
 * B0.5 T18 (R9, R10): the gesture-to-command logic of the sketch tools.
 *
 * A gesture previews as a screen-only transform of what is drawn, and on release becomes ONE
 * command. The first part checks each gesture alone; the second runs table 8.4 of the
 * specification through the same functions and the real core, in this thread (the worker
 * protocol, the state link and a stand-in server: `plot-entry/test-link.ts`). Every expected
 * number comes from the table or from a formula written beside it, never from the code.
 */
import { readFile } from "node:fs/promises";
import { describe, expect, test } from "vitest";
import { loadCore } from "../core.js";
import { testLink } from "../plot-entry/test-link.js";
import type { Entry, ObjectAnswer, RawCommand, Transform } from "../state/generated/core-api.js";
import { applyAffine, dragResult, handlesOf, shapeOf, type Shape } from "./gestures.js";
import { propertyCommand } from "./properties.js";
import { snapPoint } from "./snap.js";
import {
  addBox,
  addBubble,
  addFree,
  freeClick,
  promote,
  remove,
  toolOf,
  EMPTY_FREE,
} from "./tools.js";

const wasm = new URL("../wasm/core_wasm_bg.wasm", import.meta.url);

const BOX: Shape = { type: "box", centre: [15, 20], width: 10, depth: 20, rotation: 0 };
const F3: Shape = {
  type: "free",
  outline: [
    [0, 0, 0],
    [10, 0, 0],
    [10, 5, 0],
    [5, 5, 0],
    [5, 10, 0],
    [0, 10, 0],
  ],
};
const ID = "0193b5000000700080000000000000e1";

const handle = (shape: Shape, id: string) => {
  const h = handlesOf(shape, 12).find((x) => x.id === id);
  if (h === undefined) throw new Error(`no handle ${id}`);
  return h;
};

/** `p` turned by `angle` radians counter-clockwise about `c`: the test's own arithmetic. */
const turn = (p: [number, number], c: [number, number], angle: number): [number, number] => [
  c[0] + (p[0] - c[0]) * Math.cos(angle) - (p[1] - c[1]) * Math.sin(angle),
  c[1] + (p[0] - c[0]) * Math.sin(angle) + (p[1] - c[1]) * Math.cos(angle),
];

describe("the tools of the registry", () => {
  test("each working Concept control names its tool", () => {
    expect(toolOf("concept.sketch.box")).toBe("box");
    expect(toolOf("concept.sketch.bubble")).toBe("bubble");
    expect(toolOf("concept.sketch.free-shape")).toBe("free");
    expect(toolOf("concept.edit.select")).toBe("select");
    expect(toolOf("concept.edit.move")).toBe("move");
    expect(toolOf("concept.edit.rotate")).toBe("rotate");
    expect(toolOf("concept.edit.delete")).toBe("delete");
    expect(toolOf("concept.edit.measure")).toBe("measure");
    expect(toolOf("concept.shape.move-a-corner")).toBe("corner");
    expect(toolOf("concept.promote-to.block")).toBe("promote");
    expect(toolOf("home.modify.stretch")).toBe("stretch");
    expect(toolOf("home.select.select")).toBe("select");
    expect(toolOf(null)).toBe("select");
    // A Site tool is not a canvas tool: the map takes its clicks.
    expect(toolOf("site.location.drop-pin")).toBeNull();
  });
});

describe("handles", () => {
  test("a box has four sides, four corners and a turning handle", () => {
    const ids = handlesOf(BOX, 12).map((h) => h.id);
    expect(ids).toEqual([
      "edge+x",
      "edge-x",
      "edge+y",
      "edge-y",
      "corner++",
      "corner+-",
      "corner-+",
      "corner--",
      "rotate",
    ]);
    // The east side's handle is at the middle of the side: (15 + 10 / 2, 20).
    expect(handle(BOX, "edge+x").at).toEqual([20, 20]);
    // The turning handle is beyond the north side, 24 px = 2 m out at 12 px per metre.
    expect(handle(BOX, "rotate").at).toEqual([15, 32]);
  });

  test("a free shape has a handle at each corner; a bubble has none", () => {
    expect(handlesOf(F3, 12).map((h) => h.at)).toEqual([
      [0, 0],
      [10, 0],
      [10, 5],
      [5, 5],
      [5, 10],
      [0, 10],
    ]);
    expect(handlesOf({ type: "bubble", centre: [5, 30], area: 50 }, 12)).toEqual([]);
  });
});

describe("one gesture, one command", () => {
  test("B0.18 T22, O1: a resize leaves the grid and rooms where they are; a rotation typed in Properties turns them", () => {
    // Resizing from one edge keeps the opposite edge still, so the rooms must stay put: no
    // with_contents.
    const r = dragResult(
      ID,
      BOX,
      "edge+x",
      handle(BOX, "edge+x").at,
      [handle(BOX, "edge+x").at[0] + 2, 20],
      {
        step: 1,
      },
    );
    expect(r.command?.name).toBe("object.transform");
    expect(r.command?.args).not.toHaveProperty("with_contents");
    expect(propertyCommand(ID, BOX, "width", 12).args).not.toHaveProperty("with_contents");
    expect(propertyCommand(ID, BOX, "rotation", 0.5).args).toEqual({
      id: ID,
      rotate: 0.5 - BOX.rotation,
      with_contents: true,
    });
  });

  test("dragging the body moves by whole grid steps", () => {
    const r = dragResult(ID, BOX, "move", [15, 20], [17.2, 18.9], { step: 1 });
    expect(r.command).toEqual({
      name: "object.transform",
      version: 1,
      // B0.18 T22, the owner's fault O1: a moved block carries its grid and rooms.
      args: { id: ID, move: [2, -1], with_contents: true },
    });
    // The preview moves what is drawn by the same 2 m east and 1 m south.
    expect(applyAffine(r.preview.affine, [15, 20])).toEqual([17, 19]);
  });

  test("a click without movement makes no command", () => {
    expect(dragResult(ID, BOX, "move", [15, 20], [15.2, 20.1], { step: 1 }).command).toBeNull();
  });

  test("dragging the east side by 2 m makes it 12 m wide, the west side staying put", () => {
    const from = handle(BOX, "edge+x").at;
    const r = dragResult(ID, BOX, "edge+x", from, [from[0] + 2.1, from[1] + 0.3], { step: 1 });
    // Width 10 + 2 = 12; the centre moves half of 2 m east: move (1, 0).
    const args = r.command?.args as Transform;
    expect(args.size).toEqual({ width: 12, depth: 20 });
    expect(args.move?.[0]).toBeCloseTo(1, 12);
    expect(args.move?.[1]).toBeCloseTo(0, 12);
    // Preview: the west side (x = 10) stays, the east side (x = 20) goes to x = 22.
    const west = applyAffine(r.preview.affine, [10, 25]);
    const east = applyAffine(r.preview.affine, [20, 25]);
    expect(west[0]).toBeCloseTo(10, 12);
    expect(east[0]).toBeCloseTo(22, 12);
    expect(east[1]).toBeCloseTo(25, 12);
  });

  test("a side cannot be dragged past the other side", () => {
    const from = handle(BOX, "edge+x").at;
    const r = dragResult(ID, BOX, "edge+x", from, [from[0] - 30, from[1]], { step: 1 });
    // The width stops at one grid step.
    expect((r.command?.args as Transform).size?.width).toBe(1);
  });

  test("a side of a turned box is dragged along the box's own axis", () => {
    // Turned 90°: the box's x axis points north. Its +x side is at (15, 25).
    const turned: Shape = { ...BOX, rotation: Math.PI / 2 };
    const from = handle(turned, "edge+x").at;
    expect(from[0]).toBeCloseTo(15, 12);
    expect(from[1]).toBeCloseTo(25, 12);
    const r = dragResult(ID, turned, "edge+x", from, [from[0] + 0.2, from[1] + 3], { step: 1 });
    const args = r.command?.args as Transform;
    expect(args.size).toEqual({ width: 13, depth: 20 });
    expect(args.move?.[0]).toBeCloseTo(0, 12);
    expect(args.move?.[1]).toBeCloseTo(1.5, 12);
  });

  test("a corner stretches both sides", () => {
    const from = handle(BOX, "corner++").at;
    expect(from).toEqual([20, 30]);
    const r = dragResult(ID, BOX, "corner++", from, [21.1, 31.9], { step: 1 });
    const args = r.command?.args as Transform;
    expect(args.size).toEqual({ width: 11, depth: 22 });
    expect(args.move?.[0]).toBeCloseTo(0.5, 12);
    expect(args.move?.[1]).toBeCloseTo(1, 12);
  });

  test("turning snaps to 15 degrees", () => {
    const from = handle(BOX, "rotate").at;
    // Dragged 31° counter-clockwise about the centre: snapped to 30° = π / 6.
    const to = turn(from, [15, 20], (31 * Math.PI) / 180);
    const r = dragResult(ID, BOX, "rotate", from, to, { step: 1 });
    expect(r.command).toEqual({
      name: "object.transform",
      version: 1,
      // B0.18 T22, O1: a turned block turns its grid and rooms with it.
      args: { id: ID, rotate: Math.PI / 6, with_contents: true },
    });
    // The preview turns the drawn box about its centre.
    const p = applyAffine(r.preview.affine, [20, 20]);
    expect(p[0]).toBeCloseTo(15 + 5 * Math.cos(Math.PI / 6), 12);
    expect(p[1]).toBeCloseTo(20 + 5 * Math.sin(Math.PI / 6), 12);
  });

  test("moving a corner of a free shape reshapes it", () => {
    const from = handle(F3, "vertex3").at;
    const r = dragResult(ID, F3, "vertex3", from, [6.1, 5.9], {
      step: 1,
      snap: (p) => snapPoint(p, { vertices: [], edges: [] }, 12, true).point,
    });
    expect(r.command).toEqual({
      name: "object.set_outline",
      version: 1,
      args: {
        id: ID,
        outline: [
          [0, 0, 0],
          [10, 0, 0],
          [10, 5, 0],
          [6, 6, 0],
          [5, 10, 0],
          [0, 10, 0],
        ],
      },
    });
    expect(r.preview.outline?.[3]).toEqual([6, 6]);
  });
});

describe("drawing a free shape", () => {
  test("clicks add corners; a click on the first closes it", () => {
    let s = EMPTY_FREE;
    for (const p of [
      [0, 0],
      [10, 0],
      [10, 5],
    ] as [number, number][]) {
      s = freeClick(s, p, 0.5).state;
    }
    const closing = freeClick(s, [0.2, 0.1], 0.5);
    // Only three corners: closing needs three, so it closes into a triangle.
    expect(closing.closed).toEqual([
      [0, 0],
      [10, 0],
      [10, 5],
    ]);
    expect(closing.state).toEqual(EMPTY_FREE);
  });
});

/** The core's answer to the `object` question. */
async function object(link: ReturnType<typeof testLink>["link"], id: string) {
  return link.query<ObjectAnswer>("object", { id });
}

test("table 8.4 through the gestures and the real core: one command each, undo restores", async () => {
  const core = await loadCore(await readFile(wasm));
  const { link } = testLink(core);
  await link.start();
  const apply = (c: RawCommand | null) => {
    if (c === null) throw new Error("the gesture made no command");
    return link.apply(c);
  };
  const commands = async () =>
    (await link.history()).filter((e: Entry) => e.kind === "command").length;

  // On the plot F2, 30 × 40 m.
  await apply({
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
  });
  const plotOnly = await link.stateHash();
  expect(await commands()).toBe(1);

  // Step 1: a box centred at (15, 20), typed 10 by 20. Area 10 × 20 = 200 m².
  const box = "0193b5000000700080000000000000b1";
  await apply(addBox(box, [15, 20], { width: 10, depth: 20, floorHeight: 3 }));
  expect((await object(link, box)).values.area).toBeCloseTo(200, 6);
  expect(await commands()).toBe(2);

  // Step 2: drag one side handle to make it 12 by 20. Area 12 × 20 = 240 m².
  let shape = shapeOf((await object(link, box)).parameters);
  if (shape === null) throw new Error("no shape");
  let from = handlesOf(shape, 12).find((h) => h.id === "edge+x")?.at ?? [0, 0];
  await apply(
    dragResult(box, shape, "edge+x", from, [from[0] + 2.2, from[1]], { step: 1 }).command,
  );
  expect((await object(link, box)).values.area).toBeCloseTo(240, 6);
  expect(await commands()).toBe(3);

  // Step 3: rotate it 30°. Area still 240 m²; the stored rotation is π / 6.
  shape = shapeOf((await object(link, box)).parameters);
  if (shape?.type !== "box") throw new Error("not a box");
  from = handlesOf(shape, 12).find((h) => h.id === "rotate")?.at ?? [0, 0];
  const to = turn(from, shape.centre, (29 * Math.PI) / 180);
  await apply(dragResult(box, shape, "rotate", from, to, { step: 1 }).command);
  const turned = await object(link, box);
  expect(turned.values.area).toBeCloseTo(240, 6);
  expect(shapeOf(turned.parameters)).toMatchObject({ rotation: Math.PI / 6 });
  expect(await commands()).toBe(4);

  // Step 4: 4 floors of 3 m (the box was added with its 3 m floor height, D-043 item 4).
  // Built-up 240 × 4 = 960 m²; height 4 × 3 = 12 m; coverage 240 / 1200 = 0.2;
  // floor area ratio 960 / 1200 = 0.8.
  await apply(propertyCommand(box, shapeOf(turned.parameters), "floors", 4));
  const totals = await link.query<Record<string, number>>("site_totals");
  expect(totals.built_up_area).toBeCloseTo(960, 6);
  expect(totals.greatest_height).toBeCloseTo(12, 9);
  expect(totals.ground_coverage).toBeCloseTo(0.2, 9);
  expect(totals.far_achieved).toBeCloseTo(0.8, 9);
  expect(totals.footprint_area).toBeCloseTo(240, 6);
  expect(await commands()).toBe(5);

  // Step 5: a bubble of 50 m². Radius √(50 / π) = 3.98942 m.
  const bubble = "0193b5000000700080000000000000b2";
  await apply(addBubble(bubble, [25, 35], 50));
  expect((await object(link, bubble)).values.radius).toBeCloseTo(Math.sqrt(50 / Math.PI), 9);
  expect(await commands()).toBe(6);

  // Step 6: a free shape with the vertices of F3. Shoelace: 75 m².
  const free = "0193b5000000700080000000000000b3";
  let drawing = EMPTY_FREE;
  let closed: [number, number][] | null = null;
  for (const p of [
    [0, 0],
    [10, 0],
    [10, 5],
    [5, 5],
    [5, 10],
    [0, 10],
    [0, 0],
  ] as [number, number][]) {
    const c = freeClick(drawing, p, 0.5);
    drawing = c.state;
    closed = c.closed;
  }
  if (closed === null) throw new Error("the free shape did not close");
  await apply(addFree(free, closed));
  expect((await object(link, free)).values.area).toBeCloseTo(75, 6);
  expect(await commands()).toBe(7);

  // Step 7: move one vertex from (5, 5) to (6, 6). Shoelace on
  // (0,0) (10,0) (10,5) (6,6) (5,10) (0,10) gives 80 m² (specification, table 8.4).
  const f = shapeOf((await object(link, free)).parameters);
  if (f === null) throw new Error("no shape");
  await apply(
    dragResult(free, f, "vertex3", [5, 5], [6.2, 5.8], {
      step: 1,
      snap: (p) => snapPoint(p, { vertices: [], edges: [] }, 12, true).point,
    }).command,
  );
  expect((await object(link, free)).values.area).toBeCloseTo(80, 6);
  expect(await commands()).toBe(8);

  // Step 8: promote the box to a block: the same identity, now a block.
  await apply(promote(box));
  expect((await object(link, box)).kind).toBe("block");
  expect(await commands()).toBe(9);

  // Delete makes one command, and undo brings the object back.
  await apply(remove(bubble));
  expect(await commands()).toBe(10);
  await link.undo();
  expect((await object(link, bubble)).id).toBe(bubble);

  // Step 9: undo eight times: the plot alone.
  for (let i = 0; i < 8; i++) await link.undo();
  expect(await link.stateHash()).toBe(plotOnly);
  expect(await link.query("children", { id: "site" })).toEqual([]);
  expect((await link.query<Record<string, number>>("site_totals")).plot_area).toBe(1200);
});
