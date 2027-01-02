/**
 * B0.18 T22 (D-130 N5, review notes): a room dragged with Snap on waits for the core's
 * `planning.snap_move`, with undo and redo held, and never waits for ever. The core is a fake
 * here: its answer is the snapped outline below, a refusal, or no answer at all.
 */
import { readFile } from "node:fs/promises";
import { beforeAll, describe, expect, test, vi } from "vitest";
import { control } from "../shell/commands.js";
import { afterHold, createShellStore } from "../shell/store.js";
import type { RawCommand } from "../state/generated/core-api.js";
import type { ModelTools } from "../state/modelContext.js";
import { loadUnits } from "../state/units.js";
import type { Vertex } from "./rooms.js";
import { usePlanning } from "./store.js";
import { gridCommand, placeDragged, PLACING, roomCommand, sendPlaced } from "./tools.js";

beforeAll(async () => {
  await loadUnits(await readFile(new URL("../wasm/core_wasm_bg.wasm", import.meta.url)));
});

function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    clear: () => {
      m.clear();
    },
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => m.delete(k),
    setItem: (k, v) => m.set(k, v),
  };
}

/** As dropped, and as the fake core snaps it (the numbers are only carried, not worked out). */
const DROPPED: Vertex[] = [
  [9.6, 30.715, 0],
  [13.57, 30.715, 0],
  [13.57, 34.085, 0],
  [9.6, 34.085, 0],
];
const SNAPPED: Vertex[] = [
  [9.515, 30.715, 0],
  [13.485, 30.715, 0],
  [13.485, 34.085, 0],
  [9.515, 34.085, 0],
];

/** A fake core whose answer to `planning.snap_move` the test settles by hand. */
function fakeCore() {
  let settle: { ok: (a: unknown) => void; fail: (e: unknown) => void } | null = null;
  const tools = {
    query: () =>
      new Promise((ok, fail) => {
        settle = { ok, fail };
      }),
  } as unknown as ModelTools;
  return {
    tools,
    answer: (outline: Vertex[]) => settle?.ok({ outline }),
    refuse: (why: string) => settle?.fail(new Error(why)),
  };
}

function setUp() {
  const shell = createShellStore(memoryStorage());
  shell.getState().setProject({ id: "p", name: "A1" }, null);
  const core = fakeCore();
  const landed: Vertex[][] = [];
  const place = (wait?: number) =>
    placeDragged(
      shell,
      core.tools,
      { room: "r", level: "l", outline: DROPPED, handle: "move" },
      (o) => landed.push(o),
      wait,
    );
  return { shell, core, landed, place };
}

const tick = () => new Promise((done) => setTimeout(done, 0));

describe("a dragged room waits for the core's snap (B0.18 T22)", () => {
  test("while the answer is on its way undo waits; then the room lands snapped", async () => {
    const { shell, core, landed, place } = setUp();
    const placed = place();
    await tick();
    expect(shell.getState().held?.why).toBe("the room is still being placed");
    core.answer(SNAPPED);
    await placed;
    expect(landed).toEqual([SNAPPED]);
    expect(shell.getState().held).toBeNull();
  });

  test("a refusal lands the room as dropped and says why", async () => {
    const { shell, core, landed, place } = setUp();
    const placed = place();
    await tick();
    core.refuse("core.planning.invalid_input: no such level");
    await placed;
    expect(landed).toEqual([DROPPED]);
    expect(shell.getState().held).toBeNull();
    expect(shell.getState().status).toContain("core.planning.invalid_input");
  });

  test("no answer within the wait: the room lands as dropped, undo goes again, and it says so", async () => {
    const { shell, landed, place } = setUp();
    // The fake core never answers, as when its worker dies without being stopped. A 50 ms wait
    // stands in for the 5 s one.
    await place(50);
    expect(landed).toEqual([DROPPED]);
    expect(shell.getState().held).toBeNull();
    expect(shell.getState().status).toContain("web.planning.snap_timeout");
  });

  test("another project opened while waiting: the late answer is dropped without a word", async () => {
    for (const late of ["answer", "refuse"] as const) {
      const { shell, core, landed, place } = setUp();
      const placed = place();
      await tick();
      shell.getState().setProject({ id: "q", name: "A2" }, null);
      expect(shell.getState().held).toBeNull();
      // The new project's own wait is not let go by the old project's answer.
      shell.getState().hold("web.planning.drag.new", "the room is still being placed");
      shell.getState().setStatus("Ready");
      if (late === "answer") core.answer(SNAPPED);
      else core.refuse("core.planning.snap_failed: lost");
      await placed;
      expect(landed).toEqual([]);
      expect(shell.getState().status).toBe("Ready");
      expect(shell.getState().held?.owner).toBe("web.planning.drag.new");
    }
  });
});

describe("a click whose command the core works out (B1.31, backlog 146)", () => {
  const room: RawCommand = { name: "space.place", version: 1, args: {} };
  const start = (wait?: number) => {
    const shell = createShellStore(memoryStorage());
    const sent: string[] = [];
    const undo = vi.fn();
    shell
      .getState()
      .setProject(
        { id: "p", name: "A1" },
        { undo, redo: vi.fn(), switchTo: vi.fn(), allProjects: vi.fn() },
      );
    const click = (name: string, make: () => Promise<RawCommand>) =>
      sendPlaced(
        shell,
        PLACING,
        make,
        () => {
          sent.push(name);
          return Promise.resolve(true);
        },
        wait,
      );
    return { shell, sent, undo, click };
  };

  test("an Undo pressed before the room is sent waits and says why; the room is sent", async () => {
    const { shell, sent, undo, click } = start();
    let answer: (c: RawCommand) => void = () => undefined;
    const placed = click("room", () => new Promise((ok) => (answer = ok)));
    shell.getState().use(control("top-bar.top-bar.undo"));
    expect(undo).not.toHaveBeenCalled();
    expect(shell.getState().status).toBe("Wait: the room is still being placed.");
    answer(room);
    expect(await placed).toBe(true);
    expect(sent).toEqual(["room"]);
    shell.getState().use(control("top-bar.top-bar.undo"));
    expect(undo).toHaveBeenCalledOnce();
  });

  test("the next click and every other change go after it, in order", async () => {
    const { shell, sent, click } = start();
    let answer: (c: RawCommand) => void = () => undefined;
    const first = click("first", () => new Promise((ok) => (answer = ok)));
    const second = click("second", () => Promise.resolve(room));
    const other = afterHold(shell, () => {
      sent.push("other");
      return Promise.resolve();
    });
    answer(room);
    await Promise.all([first, second, other]);
    expect(sent[0]).toBe("first");
    expect([...sent].sort()).toEqual(["first", "other", "second"]);
    expect(shell.getState().held).toBeNull();
  });

  test("a refusal and a core that never answers place nothing and let Undo go", async () => {
    const { shell, sent, click } = start(50);
    await expect(click("a", () => Promise.reject(new Error("no")))).rejects.toThrow("no");
    expect(shell.getState().held).toBeNull();
    const never = click("b", () => new Promise(() => undefined));
    await expect(never).rejects.toThrow("web.planning.place_timeout");
    expect(shell.getState().held).toBeNull();
    expect(sent).toEqual([]);
  });

  test("another project opened while a click waits for the one before it: neither is sent", async () => {
    const { shell, sent, click } = start();
    let answer: (c: RawCommand) => void = () => undefined;
    const first = click("first", () => new Promise((ok) => (answer = ok)));
    const second = click("second", () => Promise.resolve(room));
    shell.getState().setProject({ id: "q", name: "A2" }, null);
    answer(room);
    expect(await Promise.all([first, second])).toEqual([null, null]);
    expect(sent).toEqual([]);
  });

  test("another project opened meanwhile: nothing is sent", async () => {
    const { shell, sent, click } = start();
    let answer: (c: RawCommand) => void = () => undefined;
    const placed = click("room", () => new Promise((ok) => (answer = ok)));
    shell.getState().setProject({ id: "q", name: "A2" }, null);
    answer(room);
    expect(await placed).toBeNull();
    expect(sent).toEqual([]);
  });
});

describe("a room drawn right after a grid lands (B0.20 try-out)", () => {
  test("snaps to the grid the core has, though the screen's list has not caught up", async () => {
    usePlanning.setState({
      levels: [{ id: "l", block: "b", label: "Box, Ground", elevation: 0 }],
      grids: [],
      choice: { ...usePlanning.getState().choice, level: "l", type: "living_room" },
    });
    // A fake core: element b has grid g, and every edge snaps to 7 (carried, not worked out).
    const asked: unknown[] = [];
    const tools = {
      query: (name: string, args: unknown) => {
        if (name === "children") return Promise.resolve([{ id: "g", kind: "grid" }]);
        asked.push((args as { grid: string }).grid);
        return Promise.resolve({ at: 7 });
      },
    } as unknown as ModelTools;
    const c = await roomCommand(tools, "r", [5.05, 10.05], [12.95, 14.95], true);
    expect(asked).toEqual(["g", "g", "g", "g"]);
    expect((c.args as { outline: Vertex[] }).outline[0]).toEqual([7, 7, 0]);
  });
});

/** B0.26, backlog 65: with the plan's Snap button off, a tool puts its corners where they were
 * clicked. The fake core snaps every edge to 7, and every grid to the corner (10, 15). */
describe("Snap off means no snap (B0.26)", () => {
  test("a room's corners are the clicked ones: (5.05, 10.05) to (12.95, 14.95)", async () => {
    usePlanning.setState({
      levels: [{ id: "l", block: "b", label: "Box, Ground", elevation: 0 }],
      grids: [],
      choice: { ...usePlanning.getState().choice, level: "l", type: "living_room" },
    });
    const tools = {
      query: (name: string) =>
        Promise.resolve(name === "children" ? [{ id: "g", kind: "grid" }] : { at: 7 }),
    } as unknown as ModelTools;
    const c = await roomCommand(tools, "r", [12.95, 10.05], [5.05, 14.95], false);
    expect((c.args as { outline: Vertex[] }).outline).toEqual([
      [5.05, 10.05, 0],
      [12.95, 10.05, 0],
      [12.95, 14.95, 0],
      [5.05, 14.95, 0],
    ]);
  });

  test("a grid starts at the click, and still grows from it over the element", async () => {
    // Bays 4 + 4 = 8 across and 5 along. The core moved the click (19.75, 15.25) onto the corner
    // (20, 15), past the middle across, so the grid grows back: origin (20 - 8, 15) = (12, 15).
    // From the click itself the origin is (19.75 - 8, 15.25) = (11.75, 15.25).
    usePlanning.setState({
      grids: [],
      choice: {
        ...usePlanning.getState().choice,
        across: "4 m, 4 m",
        along: "5 m",
        bays: { across: null, along: null },
      },
    });
    const tools = {
      query: () => Promise.resolve({ at: [20, 15], to: "the corner", origin: [12, 15] }),
    } as unknown as ModelTools;
    const units = {
      system: "metric",
      length: "m",
      choice: {
        length: "m",
        area: "m2",
        plot_area: "m2",
        inch_fraction: 8,
        grouping: "international",
      },
    } as const;
    const originWith = async (snap: boolean) =>
      (
        (await gridCommand(tools, "g", "b", [19.75, 15.25], units, snap)).args as {
          origin: [number, number];
        }
      ).origin;
    expect(await originWith(true)).toEqual([12, 15]);
    expect(await originWith(false)).toEqual([11.75, 15.25]);
  });
});
