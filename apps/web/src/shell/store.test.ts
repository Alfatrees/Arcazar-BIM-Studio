/**
 * The screen state of the workspace (B0.5 T8): panels, themes, visual styles, screen states and
 * open views. Checks R22 and R23 at the level of the state; the browser tests check the screen.
 */
import { describe, expect, test } from "vitest";
import { controls, laterOf } from "./commands.js";
import { useViews } from "../views/store.js";
import {
  afterHold,
  createShellStore,
  PANEL_LIMITS,
  panelShown,
  parametersShown,
  shownViews,
  type ShellState,
} from "./store.js";

/** A stand-in for the browser's local storage, kept between two stores to act as a reload. */
function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => {
      data.clear();
    },
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => {
      data.delete(k);
    },
    setItem: (k, v) => {
      data.set(k, v);
    },
  };
}

/** The earlier screen, which the tests up to those of the new screen were written for: the new one is the
 * standard since D-207, and a person comes back to the earlier one in the settings. */
function earlierScreen(storage: Storage) {
  const store = createShellStore(storage);
  store.getState().setNewScreen(false);
  return store;
}

describe("themes and visual styles (R23)", () => {
  test("dark is the default theme, and both windows start shaded", () => {
    const s = earlierScreen(memoryStorage()).getState();
    expect(s.theme).toBe("dark");
    expect(s.styles).toEqual({ plan: "shaded", "3d": "shaded" });
  });

  test("the theme and each window's visual style are remembered across a reload", () => {
    const storage = memoryStorage();
    const first = earlierScreen(storage);
    first.getState().setTheme("light");
    first.getState().setStyle("3d", "wireframe");
    const reloaded = createShellStore(storage).getState();
    expect(reloaded.theme).toBe("light");
    expect(reloaded.styles).toEqual({ plan: "shaded", "3d": "wireframe" });
  });

  test("choosing the wireframe theme draws both windows as wireframe", () => {
    const store = earlierScreen(memoryStorage());
    store.getState().setTheme("wireframe");
    expect(store.getState().styles).toEqual({ plan: "wireframe", "3d": "wireframe" });
  });

  test("density and reduced motion are remembered; units are the project's, not the shell's", () => {
    const storage = memoryStorage();
    const first = earlierScreen(storage).getState();
    first.setDensity("comfortable");
    first.setReducedMotion(true);
    const reloaded = createShellStore(storage).getState();
    expect(reloaded.density).toBe("comfortable");
    expect(reloaded.reducedMotion).toBe(true);
    // B0.18 R16: the status bar shows the project's units; the shell keeps no length unit.
    expect("lengthUnit" in reloaded).toBe(false);
  });
});

describe("panels (R22)", () => {
  // D-121 item 4, D-125 item 3: Properties is the left dock's third tab, and Figures is closed
  // until asked for.
  test("the left dock and Arcazar AI start open; Figures and the command line closed", () => {
    const { panels, leftTab } = earlierScreen(memoryStorage()).getState();
    expect(panels.left.open && leftTab === "browser").toBe(true);
    expect(panels.figures.open).toBe(false);
    expect(panels.ai.open).toBe(true);
    expect(panels.commandLine.open).toBe(false);
  });

  test("a panel button closes its open panel and reopens it, not minimised", () => {
    const store = earlierScreen(memoryStorage());
    store.getState().minimise("ai");
    expect(store.getState().panels.ai.minimised).toBe(true);
    store.getState().pressPanelButton("ai");
    expect(store.getState().panels.ai.open).toBe(false);
    store.getState().pressPanelButton("ai");
    expect(store.getState().panels.ai).toMatchObject({ open: true, minimised: false });
  });

  test("the Properties button opens the left dock on its tab, lit; a second press closes it", () => {
    const store = earlierScreen(memoryStorage());
    expect(store.getState().isLit("properties")).toBe(false);
    store.getState().pressPanelButton("properties");
    expect(store.getState()).toMatchObject({
      leftTab: "properties",
      panels: { left: { open: true } },
    });
    expect(store.getState().isLit("properties")).toBe(true);
    expect(store.getState().isLit("browser")).toBe(false);
    store.getState().pressPanelButton("properties");
    expect(store.getState().panels.left.open).toBe(false);
    expect(store.getState().isLit("properties")).toBe(false);
  });

  test("the Project browser and Layers buttons share the left panel", () => {
    const store = earlierScreen(memoryStorage());
    expect(store.getState().leftTab).toBe("browser");
    store.getState().pressPanelButton("layers");
    expect(store.getState().leftTab).toBe("layers");
    expect(store.getState().panels.left.open).toBe(true);
    store.getState().pressPanelButton("layers");
    expect(store.getState().panels.left.open).toBe(false);
    store.getState().pressPanelButton("browser");
    expect(store.getState()).toMatchObject({
      leftTab: "browser",
      panels: { left: { open: true } },
    });
  });

  test("a panel is lit exactly while it shows", () => {
    const store = earlierScreen(memoryStorage());
    expect(store.getState().isLit("browser")).toBe(true);
    expect(store.getState().isLit("layers")).toBe(false);
    store.getState().pressPanelButton("figures");
    expect(store.getState().isLit("figures")).toBe(true);
    store.getState().close("figures");
    expect(store.getState().isLit("figures")).toBe(false);
  });

  test("resizing keeps a panel inside its limits", () => {
    const store = earlierScreen(memoryStorage());
    store.getState().resize("left", 10, 10);
    expect(store.getState().panels.left.width).toBe(PANEL_LIMITS.minWidth);
    expect(store.getState().panels.left.height).toBe(PANEL_LIMITS.minHeight);
    store.getState().resize("left", 300, 420);
    expect(store.getState().panels.left).toMatchObject({ width: 300, height: 420 });
    store.getState().resize("left", 5000, 5000);
    expect(store.getState().panels.left.width).toBe(PANEL_LIMITS.maxWidth);
  });
});

describe("screen states, windows and views", () => {
  test("collapse and view only, and back to open", () => {
    const store = earlierScreen(memoryStorage());
    store.getState().toggleCollapsed();
    expect(store.getState().screen).toBe("collapsed");
    store.getState().toggleCollapsed();
    expect(store.getState().screen).toBe("open");
    store.getState().setScreen("viewOnly");
    expect(store.getState().screen).toBe("viewOnly");
    store.getState().setScreen("open");
    expect(store.getState().screen).toBe("open");
  });

  test("the plan alone fills the screen at the start; 3D and side by side are chosen (D-171)", () => {
    const store = earlierScreen(memoryStorage());
    expect(store.getState().views).toEqual(["plan-ground", "3d-south-east"]);
    expect(shownViews(store.getState())).toEqual(["plan-ground"]);
    store.getState().chooseView("3d-south-east");
    expect(shownViews(store.getState())).toEqual(["3d-south-east"]);
    store.getState().runScreenAction("windows.two");
    expect(shownViews(store.getState())).toEqual(["plan-ground", "3d-south-east"]);
    // Back to one window: the view the person was in, here the plan.
    store.getState().chooseView("plan-ground");
    store.getState().runScreenAction("windows.two");
    store.getState().runScreenAction("windows.one");
    expect(shownViews(store.getState())).toEqual(["plan-ground"]);
  });

  test("closing a view's tab closes it; opening brings it back", () => {
    const store = earlierScreen(memoryStorage());
    store.getState().closeView("3d-south-east");
    expect(store.getState().views).toEqual(["plan-ground"]);
    store.getState().openView("3d-south-east");
    expect(store.getState().views).toEqual(["plan-ground", "3d-south-east"]);
    expect(store.getState().activeView).toBe("3d-south-east");
  });
});

/** A store with the plan and the 3D view side by side, as a person chooses it (D-171). */
function sideBySide() {
  const store = earlierScreen(memoryStorage());
  store.getState().setWindows("two");
  return store;
}

describe("the Programme as a view (B0.18 T22, F7, D-130)", () => {
  test("a Program tool opens it in the 3D window's place; closing it brings the 3D view back", () => {
    const store = earlierScreen(memoryStorage());
    store.getState().runScreenAction("programme.rooms");
    expect(store.getState().views).toEqual(["plan-ground", "programme", "3d-south-east"]);
    expect(store.getState().activeView).toBe("programme");
    expect(store.getState().programmeTab).toBe("rooms");
    // A second Program tool changes the tab, not the views.
    store.getState().runScreenAction("programme.matrix");
    expect(store.getState().views).toEqual(["plan-ground", "programme", "3d-south-east"]);
    expect(store.getState().programmeTab).toBe("matrix");
    store.getState().closeView("programme");
    expect(store.getState().views).toEqual(["plan-ground", "3d-south-east"]);
    // Opened from the views menu, it takes the same place.
    store.getState().openView("programme");
    expect(store.getState().views).toEqual(["plan-ground", "programme", "3d-south-east"]);
  });

  // Review of 142 (D-130): the Programme always takes the 3D view's window, whatever the order;
  // choosing a 3D view or a 3D control closes it; opening the plan always shows the plan.
  const shown = (store: ReturnType<typeof createShellStore>) => shownViews(store.getState());

  test("plan then 3D: the Programme shows beside the plan, in the 3D view's window", () => {
    const store = sideBySide();
    store.getState().runScreenAction("programme.schedule");
    expect(shown(store)).toEqual(["plan-ground", "programme"]);
  });

  test("3D then plan: the Programme takes the 3D view's window, not the plan's", () => {
    const store = sideBySide();
    store.getState().closeView("plan-ground");
    store.getState().openView("plan-ground");
    expect(store.getState().views).toEqual(["3d-south-east", "plan-ground"]);
    store.getState().runScreenAction("programme.schedule");
    expect(shown(store)).toEqual(["programme", "plan-ground"]);
    // Opening the plan always shows the plan.
    store.getState().openView("plan-ground");
    expect(shown(store)).toContain("plan-ground");
    expect(shown(store)).toContain("programme");
  });

  test("with the 3D view closed, the Programme shows beside the plan", () => {
    const store = sideBySide();
    store.getState().closeView("3d-south-east");
    store.getState().runScreenAction("programme.schedule");
    expect(shown(store)).toEqual(["plan-ground", "programme"]);
  });

  test("choosing the 3D view, opening it, or a 3D control closes the Programme", () => {
    for (const act of [
      (st: ReturnType<typeof createShellStore>) => {
        st.getState().chooseView("3d-south-east");
      },
      (st: ReturnType<typeof createShellStore>) => {
        st.getState().openView("3d-south-east");
      },
      (st: ReturnType<typeof createShellStore>) => {
        st.getState().runScreenAction("view.3d");
      },
      (st: ReturnType<typeof createShellStore>) => {
        st.getState().setStyle("3d", "wireframe");
      },
      (st: ReturnType<typeof createShellStore>) => {
        st.getState().fitView("3d");
      },
    ]) {
      const store = sideBySide();
      store.getState().runScreenAction("programme.rooms");
      act(store);
      expect(store.getState().views).not.toContain("programme");
      expect(shown(store)).toEqual(["plan-ground", "3d-south-east"]);
    }
  });

  test("the ribbon's visual style, with the Programme chosen, closes it and styles the 3D view", () => {
    for (const style of ["wireframe", "shaded"] as const) {
      const store = sideBySide();
      if (style === "shaded") store.getState().setStyle("3d", "wireframe");
      store.getState().runScreenAction("programme.rooms");
      expect(store.getState().activeView).toBe("programme");
      store.getState().runScreenAction(`style.${style}`);
      expect(store.getState().views).not.toContain("programme");
      expect(store.getState().styles["3d"]).toBe(style);
      expect(store.getState().styles.plan).toBe("shaded");
      expect(shown(store)).toEqual(["plan-ground", "3d-south-east"]);
    }
  });

  test("in One window, a 3D control with the Programme shown closes it and shows the 3D view", () => {
    const routes: [string, (st: ReturnType<typeof createShellStore>) => void][] = [
      [
        "visual style",
        (st) => {
          st.getState().runScreenAction("style.wireframe");
        },
      ],
      [
        "Fit",
        (st) => {
          st.getState().fitView("3d");
        },
      ],
      [
        "the 3D tab",
        (st) => {
          st.getState().chooseView("3d-south-east");
        },
      ],
    ];
    for (const [name, act] of routes) {
      const store = earlierScreen(memoryStorage());
      store.getState().runScreenAction("windows.one");
      store.getState().chooseView("plan-ground");
      store.getState().runScreenAction("programme.rooms");
      expect(shown(store)).toEqual(["programme"]);
      act(store);
      expect(shown(store), name).toEqual(["3d-south-east"]);
      expect(store.getState().views, name).not.toContain("programme");
    }
  });

  test("Two windows with the Programme open keeps it beside the plan, the plan chosen", () => {
    const store = earlierScreen(memoryStorage());
    store.getState().runScreenAction("windows.one");
    store.getState().runScreenAction("programme.rooms");
    expect(shown(store)).toEqual(["programme"]);
    store.getState().runScreenAction("windows.two");
    expect(shown(store)).toEqual(["plan-ground", "programme"]);
    expect(store.getState().activeView).toBe("plan-ground");
  });

  test("in One window, closing the Programme returns to the view shown before it", () => {
    for (const before of ["plan-ground", "3d-south-east"] as const) {
      const store = earlierScreen(memoryStorage());
      store.getState().runScreenAction("windows.one");
      store.getState().chooseView(before);
      store.getState().runScreenAction("programme.matrix");
      expect(shown(store)).toEqual(["programme"]);
      store.getState().closeView("programme");
      expect(shown(store)).toEqual([before]);
    }
  });

  test("a project switch closes the Programme", () => {
    const store = sideBySide();
    store.getState().setProject({ id: "a", name: "A" }, null);
    store.getState().runScreenAction("programme.rooms");
    store.getState().setProject({ id: "a", name: "A, renamed" }, null);
    expect(store.getState().views).toContain("programme");
    store.getState().setProject({ id: "b", name: "B" }, null);
    expect(store.getState().views).toEqual(["plan-ground", "3d-south-east"]);
    expect(shown(store)).toEqual(["plan-ground", "3d-south-east"]);
  });
});

describe("greyed controls do nothing (V16)", () => {
  test("using any later control leaves the whole screen state unchanged", () => {
    const store = earlierScreen(memoryStorage());
    const later = controls.filter((c) => laterOf(c) !== undefined);
    expect(later.length).toBeGreaterThan(100);
    const before = JSON.stringify(store.getState());
    for (const control of later) store.getState().use(control);
    expect(JSON.stringify(store.getState())).toBe(before);
  });

  test("using a working tool makes it the active tool and shows its prompt", () => {
    const store = earlierScreen(memoryStorage());
    const box = controls.find((c) => c.id === "concept.sketch.box");
    expect(box).toBeDefined();
    if (box) store.getState().use(box);
    expect(store.getState().activeTool).toBe("concept.sketch.box");
    expect(store.getState().status).toMatch(/^Box/);
  });
});

describe("the open project (T9 to T12)", () => {
  const undo = () => {
    const c = controls.find((x) => x.id === "top-bar.top-bar.undo");
    if (c === undefined) throw new Error("no undo control");
    return c;
  };
  const redo = () => {
    const c = controls.find((x) => x.id === "top-bar.top-bar.redo");
    if (c === undefined) throw new Error("no redo control");
    return c;
  };

  test("each undo and redo sent to the project is counted, so a tool can drop what it waits on (F15)", () => {
    // Recheck of pull request 160: the Room tool drops its pending first corner on Undo and Redo
    // themselves, not only when the model is drawn again.
    const store = earlierScreen(memoryStorage());
    expect(store.getState().historyMoves).toBe(0);
    store.getState().use(undo());
    expect(store.getState().historyMoves).toBe(0);
    store.getState().setProject(
      { id: "p", name: "A1" },
      {
        undo: () => undefined,
        redo: () => undefined,
        switchTo: () => undefined,
        allProjects: () => undefined,
      },
    );
    store.getState().use(undo());
    store.getState().use(redo());
    expect(store.getState().historyMoves).toBe(2);
  });

  test("undo and redo go to the open project; with none open, nothing happens", () => {
    const store = earlierScreen(memoryStorage());
    store.getState().use(undo());
    expect(store.getState().status).toBe("Nothing to undo.");
    const calls: string[] = [];
    store.getState().setProject(
      { id: "p", name: "A1" },
      {
        undo: () => calls.push("undo"),
        redo: () => calls.push("redo"),
        switchTo: () => undefined,
        allProjects: () => undefined,
      },
    );
    store.getState().use(undo());
    expect(calls).toEqual(["undo"]);
  });

  test("while a change is on its way (B0.18 T22, D-130 N5), undo and redo wait and say so", () => {
    const store = earlierScreen(memoryStorage());
    const calls: string[] = [];
    store.getState().setProject(
      { id: "p", name: "A1" },
      {
        undo: () => calls.push("undo"),
        redo: () => calls.push("redo"),
        switchTo: () => undefined,
        allProjects: () => undefined,
      },
    );
    expect(store.getState().hold("plan", "the room is still being placed")).toBe(true);
    store.getState().use(undo());
    expect(calls).toEqual([]);
    expect(store.getState().status).toBe("Wait: the room is still being placed.");
    store.getState().use(redo());
    expect(calls).toEqual([]);
    expect(store.getState().status).toBe("Wait: the room is still being placed.");
    store.getState().release("plan");
    store.getState().use(undo());
    store.getState().use(redo());
    expect(calls).toEqual(["undo", "redo"]);
  });

  test("only the holder lets undo go again, and a hold must say why (B0.18 T22)", () => {
    const store = earlierScreen(memoryStorage());
    expect(() => store.getState().hold("plan", "")).toThrow();
    expect(() => store.getState().hold("plan", "   ")).toThrow();
    expect(store.getState().held).toBeNull();
    expect(store.getState().hold("plan", "the room is still being placed")).toBe(true);
    // A second part may not take over the hold, nor release one it does not own.
    expect(store.getState().hold("other", "something else")).toBe(false);
    store.getState().release("other");
    expect(store.getState().held).toEqual({
      owner: "plan",
      why: "the room is still being placed",
    });
    store.getState().release("plan");
    expect(store.getState().held).toBeNull();
  });

  test("a command waits while a drag's change is on its way, and goes after it (B0.26)", async () => {
    const store = earlierScreen(memoryStorage());
    const sent: string[] = [];
    const send = (name: string) =>
      afterHold(store, () => {
        sent.push(name);
        return Promise.resolve(name);
      });
    store.getState().hold("plan", "the room is still being placed");
    const waiting = [send("rename"), send("delete")];
    await Promise.resolve();
    expect(sent).toEqual([]);
    // As the drag lands: it lets go, then sends its own change at once.
    store.getState().release("plan");
    const drag = send("drag");
    expect(await Promise.all([...waiting, drag])).toEqual(["rename", "delete", "drag"]);
    expect(sent).toEqual(["drag", "rename", "delete"]);
  });

  test("opening another project lets undo and redo go again (B0.18 T22)", () => {
    const store = earlierScreen(memoryStorage());
    store.getState().hold("plan", "the room is still being placed");
    store.getState().setProject({ id: "q", name: "A2" }, null);
    expect(store.getState().held).toBeNull();
    store.getState().use(undo());
    expect(store.getState().status).toBe("Nothing to undo.");
  });

  test("selecting an object names it, and a new project starts with nothing selected", () => {
    const store = earlierScreen(memoryStorage());
    store.getState().select("0193b500000070008000000000000001");
    expect(store.getState().selection).toBe("0193b500000070008000000000000001");
    expect(store.getState().status).toBe("Selected 0193b500000070008000000000000001.");
    store.getState().setProject({ id: "q", name: "A2" }, null);
    expect(store.getState().selection).toBeNull();
  });

  test("the save state says how many changes wait to be sent", () => {
    const store = earlierScreen(memoryStorage());
    store.getState().setLink({ connection: "offline", unsent: 3 });
    store.getState().runScreenAction("project.saveState");
    expect(store.getState().status).toBe("3 changes wait to be sent to the server.");
    store.getState().setLink({ connection: "online", unsent: 0 });
    store.getState().runScreenAction("project.saveState");
    expect(store.getState().status).toBe("All changes are saved.");
  });

  test("open, new and recent project open the Projects menu", () => {
    const store = earlierScreen(memoryStorage());
    for (const action of ["project.open", "project.new", "project.recent"] as const) {
      store.getState().setMenu(null);
      store.getState().runScreenAction(action);
      expect(store.getState().menu).toBe("projects");
    }
  });
});

describe("layers and fitting (B0.5 T17, T20)", () => {
  test("ticking a layer switches the panel to the ticked set; solo and all keep the ticks", () => {
    const store = earlierScreen(memoryStorage());
    expect(store.getState().layers).toEqual({ scope: "all", hidden: [], active: null });
    store.getState().toggleLayer("boxes");
    expect(store.getState().layers).toEqual({ scope: "set", hidden: ["boxes"], active: null });
    store.getState().chooseLayer("free");
    store.getState().setLayerScope("solo");
    expect(store.getState().layers).toEqual({ scope: "solo", hidden: ["boxes"], active: "free" });
    store.getState().toggleLayer("boxes");
    expect(store.getState().layers.hidden).toEqual([]);
  });

  test("Fit is asked of one window at a time", () => {
    const store = earlierScreen(memoryStorage());
    store.getState().fitView("plan");
    store.getState().fitView("plan");
    store.getState().fitView("3d");
    expect(store.getState().fits).toEqual({ plan: 2, "3d": 1 });
  });
});

describe("unfinished work and the tool queue (B0.19, D-152)", () => {
  const tool = (id: string) => {
    const c = controls.find((x) => x.id === id);
    if (c === undefined) throw new Error(`no control ${id}`);
    return c;
  };
  const free = () => tool("concept.sketch.free-shape");
  const box = () => tool("concept.sketch.box");
  const bubble = () => tool("concept.sketch.bubble");
  const corners = (count: number) => ({ count, what: count === 1 ? "corner" : "corners" });
  const editor = {
    undo: () => undefined,
    redo: () => undefined,
    switchTo: () => undefined,
    allProjects: () => undefined,
  };

  test("R1: another tool asked for while work is unfinished waits in the queue, once", () => {
    const store = earlierScreen(memoryStorage());
    const s = () => store.getState();
    s().use(free());
    s().setWork("plan", corners(3), () => undefined);
    s().use(box());
    s().use(box());
    expect(s().activeTool).toBe("concept.sketch.free-shape");
    expect(s().queue.map((q) => q.id)).toEqual(["concept.sketch.box"]);
    expect(s().status).toBe("Next: Box. Finish the corners with Enter, or discard it.");
    s().setWork("plan", corners(1));
    expect(s().status).toBe("Next: Box. Finish the corner with Enter, or discard it.");
    s().setWork("plan", corners(3));
    s().use(bubble());
    expect(s().queue.map((q) => q.id)).toEqual(["concept.sketch.box", "concept.sketch.bubble"]);
    expect(s().status).toBe(
      "Next: Box, then Bubble. Finish the corners with Enter, or discard it.",
    );
  });

  test("R2: when the work becomes its command, the first queued tool is armed", () => {
    const store = earlierScreen(memoryStorage());
    const s = () => store.getState();
    s().use(free());
    s().setWork("plan", corners(3), () => undefined);
    s().use(box());
    s().use(bubble());
    s().setWork("plan", null);
    expect(s().activeTool).toBe("concept.sketch.box");
    expect(s().queue.map((q) => q.id)).toEqual(["concept.sketch.bubble"]);
    expect(s().status).toBe(box().prompt);
  });

  test("R3: clearing the queue keeps the current tool and its work", () => {
    const store = earlierScreen(memoryStorage());
    const s = () => store.getState();
    s().use(free());
    s().setWork("plan", corners(3), () => undefined);
    s().use(box());
    s().clearQueue();
    expect(s().queue).toEqual([]);
    expect(s().activeTool).toBe("concept.sketch.free-shape");
    expect(s().works).toEqual({ plan: corners(3) });
    s().setWork("plan", null);
    expect(s().activeTool).toBe("concept.sketch.free-shape");
  });

  test("R4, R5: the first discard asks and keeps the work; the second drops it and moves on", () => {
    const store = earlierScreen(memoryStorage());
    const s = () => store.getState();
    let dropped = 0;
    s().use(free());
    s().setWork("plan", corners(3), () => {
      dropped++;
    });
    s().use(box());
    expect(s().discard()).toBe(true);
    expect(dropped).toBe(0);
    expect(s().status).toBe("Press Escape again to discard 3 corners.");
    expect(s().works).toEqual({ plan: corners(3) });
    expect(s().discard()).toBe(true);
    expect(dropped).toBe(1);
    expect(s().works).toEqual({});
    expect(s().activeTool).toBe("concept.sketch.box");
  });

  test("R4: a discard with nothing unfinished does nothing and says so to its caller", () => {
    const store = earlierScreen(memoryStorage());
    expect(store.getState().discard()).toBe(false);
  });

  test("R4: new work after the question asks again", () => {
    const store = earlierScreen(memoryStorage());
    const s = () => store.getState();
    let dropped = 0;
    s().use(free());
    s().setWork("plan", corners(3), () => {
      dropped++;
    });
    s().discard();
    s().setWork("plan", corners(4), () => {
      dropped++;
    });
    s().discard();
    expect(dropped).toBe(0);
    expect(s().status).toBe("Press Escape again to discard 4 corners.");
  });

  test("R4: discarding with nothing queued keeps the tool armed, to continue", () => {
    const store = earlierScreen(memoryStorage());
    const s = () => store.getState();
    s().use(free());
    s().setWork("plan", corners(1), () => undefined);
    s().discard();
    s().discard();
    expect(s().activeTool).toBe("concept.sketch.free-shape");
    expect(s().status).toBe("Discarded 1 corner.");
  });

  test("R4: closing a tool's panel with unfinished work asks first, then discards and closes", () => {
    const store = earlierScreen(memoryStorage());
    const s = () => store.getState();
    let dropped = 0;
    s().use(free());
    s().setWork("site", { count: 2, what: "typed values", finish: "Apply" }, () => {
      dropped++;
    });
    s().stopTool();
    expect(s().activeTool).toBe("concept.sketch.free-shape");
    expect(s().status).toBe("Press Escape again to discard 2 typed values.");
    s().stopTool();
    expect(dropped).toBe(1);
    expect(s().activeTool).toBe(null);
    s().use(box());
    s().stopTool();
    expect(s().activeTool).toBe(null);
  });

  test("V8: one tool is armed at a time, and a project switch clears the work and the queue", () => {
    const store = earlierScreen(memoryStorage());
    const s = () => store.getState();
    s().setProject({ id: "p", name: "A1" }, editor);
    s().use(free());
    s().setWork("plan", corners(3), () => undefined);
    s().use(box());
    s().use(bubble());
    expect(s().activeTool).toBe("concept.sketch.free-shape");
    s().setProject({ id: "q", name: "B1" }, editor);
    expect(s().works).toEqual({});
    expect(s().queue).toEqual([]);
    s().setWork("plan", null);
    expect(s().activeTool).toBe("concept.sketch.free-shape");
  });

  test("V9: a part that closes while holding work leaves no record, and the queue moves on", () => {
    const store = earlierScreen(memoryStorage());
    const s = () => store.getState();
    s().use(free());
    s().setWork("plan", corners(3), () => undefined);
    s().setWork("site", { count: 1, what: "typed value", finish: "Apply" }, () => undefined);
    s().use(box());
    s().setWork("plan", null);
    expect(s().activeTool).toBe("concept.sketch.free-shape");
    s().setWork("site", null);
    expect(s().activeTool).toBe("concept.sketch.box");
  });
});

describe("the discard question goes stale with what is on screen (B0.19 review)", () => {
  const tool = (id: string) => {
    const c = controls.find((x) => x.id === id);
    if (c === undefined) throw new Error(`no control ${id}`);
    return c;
  };
  const corners = { count: 3, what: "corners" };

  test("a tool asked for after the question replaces it, so the next discard asks again", () => {
    const store = earlierScreen(memoryStorage());
    const s = () => store.getState();
    let dropped = 0;
    s().use(tool("concept.sketch.free-shape"));
    s().setWork("plan", corners, () => {
      dropped++;
    });
    s().discard();
    s().use(tool("concept.sketch.box"));
    s().discard();
    expect(dropped).toBe(0);
    expect(s().status).toBe("Press Escape again to discard 3 corners.");
  });

  test("another message after the question replaces it, so the next discard asks again", () => {
    const store = earlierScreen(memoryStorage());
    const s = () => store.getState();
    let dropped = 0;
    s().setWork("plan", corners, () => {
      dropped++;
    });
    s().discard();
    s().setStatus("The model changed. Your 3 corners are kept and checked when you finish.");
    s().discard();
    expect(dropped).toBe(0);
  });

  test("a panel's Close asked about, then the work finished by its command, keeps the tool", () => {
    const store = earlierScreen(memoryStorage());
    const s = () => store.getState();
    s().use(tool("concept.sketch.free-shape"));
    s().setWork("site", { count: 2, what: "typed values", finish: "Apply" }, () => undefined);
    s().stopTool();
    s().setWork("site", null);
    expect(s().activeTool).toBe("concept.sketch.free-shape");
  });

  test("a panel's Close asked about, then more typing, then Escape twice keeps the tool", () => {
    const store = earlierScreen(memoryStorage());
    const s = () => store.getState();
    s().use(tool("concept.sketch.free-shape"));
    s().setWork("site", { count: 2, what: "typed values", finish: "Apply" }, () => undefined);
    s().stopTool();
    s().setWork("site", { count: 3, what: "typed values", finish: "Apply" }, () => undefined);
    s().discard();
    s().discard();
    expect(s().works).toEqual({});
    expect(s().activeTool).toBe("concept.sketch.free-shape");
  });
});

describe("one layout (B0.23 R13, R14, D-180)", () => {
  test("Rules and Reports share one place: opening one closes the other", () => {
    const store = earlierScreen(memoryStorage());
    store.getState().runScreenAction("panel.rules");
    store.getState().runScreenAction("panel.reports");
    expect(store.getState().panels.reports.open).toBe(true);
    expect(store.getState().panels.rules.open).toBe(false);
  });

  test("a narrow window shows one side; opening a panel brings its side forward", () => {
    const store = earlierScreen(memoryStorage());
    store.getState().setNarrow(true);
    expect(panelShown(store.getState(), "left")).toBe(true);
    expect(panelShown(store.getState(), "ai")).toBe(false);
    store.getState().runScreenAction("panel.rules");
    expect(panelShown(store.getState(), "rules")).toBe(true);
    expect(panelShown(store.getState(), "left")).toBe(false);
    // Nothing was closed: in a wide window both sides are back.
    store.getState().setNarrow(false);
    expect(panelShown(store.getState(), "left")).toBe(true);
    expect(panelShown(store.getState(), "rules")).toBe(true);
  });

  test("a tool, a view or a panel of the left ends the comparison; one of the right does not", () => {
    const ends: [
      string,
      (s: ReturnType<ReturnType<typeof createShellStore>["getState"]>) => void,
    ][] = [
      [
        "a drawing tool",
        (s) => {
          s.runScreenAction("tool.select");
        },
      ],
      [
        "a view",
        (s) => {
          s.openView("programme");
        },
      ],
      [
        "a window's tab",
        (s) => {
          s.chooseView("plan-ground");
        },
      ],
      [
        "two windows",
        (s) => {
          s.runScreenAction("windows.two");
        },
      ],
      [
        "the browser",
        (s) => {
          s.runScreenAction("panel.browser");
        },
      ],
    ];
    for (const [name, act] of ends) {
      const store = earlierScreen(memoryStorage());
      store.getState().compare(true);
      act(store.getState());
      expect(store.getState().comparing, name).toBe(false);
    }
    const store = earlierScreen(memoryStorage());
    store.getState().compare(true);
    store.getState().runScreenAction("panel.rules");
    expect(store.getState().comparing).toBe(true);
  });

  test("planned tools are hidden at first, and the choice is remembered", () => {
    const storage = memoryStorage();
    const first = earlierScreen(storage);
    expect(first.getState().plannedTools).toBe(false);
    first.getState().runScreenAction("tools.planned");
    expect(createShellStore(storage).getState().plannedTools).toBe(true);
  });
});

describe("the new screen (B0.24, R23)", () => {
  test("it is the standard, opens light, and each screen keeps its own theme", () => {
    const storage = memoryStorage();
    const store = createShellStore(storage);
    expect(store.getState()).toMatchObject({ newScreen: true, theme: "light" });
    // Asked for twice, it changes nothing.
    store.getState().setNewScreen(true);
    expect(store.getState().theme).toBe("light");
    store.getState().setTheme("dark");
    store.getState().setNewScreen(false);
    expect(store.getState().theme).toBe("dark");
    store.getState().setTheme("wireframe");
    // Who goes back to the earlier screen stays on it.
    const reloaded = createShellStore(storage);
    expect(reloaded.getState()).toMatchObject({ newScreen: false, theme: "wireframe" });
    reloaded.getState().setNewScreen(true);
    expect(reloaded.getState().theme).toBe("dark");
  });

  test("who had the earlier screen before it was the standard is moved once (D-207)", () => {
    const kept = (newScreen: boolean, theme: string, otherTheme: string) => {
      const storage = memoryStorage();
      storage.setItem(
        "arcazar.appearance",
        JSON.stringify({ state: { newScreen, theme, otherTheme, density: "roomy" }, version: 0 }),
      );
      return createShellStore(storage).getState();
    };
    expect(kept(false, "wireframe", "light")).toMatchObject({
      newScreen: true,
      theme: "light",
      otherTheme: "wireframe",
      density: "roomy",
    });
    expect(kept(true, "dark", "wireframe")).toMatchObject({ newScreen: true, theme: "dark" });
  });

  test("one panel stands at the left; its box opens and folds it, and actions lead to it (R35)", () => {
    const store = createShellStore(memoryStorage());
    const s = () => store.getState();
    s().setNewScreen(true);
    expect(s().panels.left.open).toBe(false);
    s().pressShelf("layers");
    expect(s()).toMatchObject({ shelf: "layers" });
    expect(s().panels.left.open).toBe(true);
    s().pressShelf("rules");
    expect(s()).toMatchObject({ shelf: "rules" });
    s().pressShelf("rules");
    expect(s().panels.left.open).toBe(false);
    for (const [action, shelf] of [
      ["browser.search", "views"],
      ["layers.show", "layers"],
      ["panel.rules", "rules"],
      ["rules.edges", "site"],
      ["panel.issues", "issues"],
      ["panel.reports", "reports"],
    ] as const) {
      s().close("left");
      s().runScreenAction(action);
      expect([s().shelf, s().panels.left.open], action).toEqual([shelf, true]);
    }
  });

  test("Rooms keeps a width of its own, and the present screen's panels are untouched (R35)", () => {
    const store = createShellStore(memoryStorage());
    const s = () => store.getState();
    s().setNewScreen(true);
    s().openShelf("rooms");
    const rooms = s().panels.left.width;
    s().openShelf("site");
    expect(s().panels.left.width).toBeLessThan(rooms);
    s().resize("left", 340, PANEL_LIMITS.minHeight);
    s().openShelf("rooms");
    expect(s().panels.left.width).toBe(rooms);
    s().openShelf("rules");
    expect(s().panels.left.width).toBe(340);
    s().setNewScreen(false);
    s().runScreenAction("panel.rules");
    expect(s().panels.rules.open).toBe(true);
  });
});

describe("the windows of each project (B0.28)", () => {
  test("a damaged or unknown memory of them opens the plan", () => {
    const bad = ["{", "7", '{"windows":"nine"}', '{"windows":"one","four":null}'];
    const good = { windows: "one", at: 0, full: false, views: ["elevation"], activeView: "roof" };
    for (const kept of [...bad, JSON.stringify({ ...good, four: [], drawn: {} })]) {
      const storage = memoryStorage();
      storage.setItem("arcazar.windows.a", kept);
      const store = createShellStore(storage);
      store.getState().setNewScreen(true);
      store.getState().setProject({ id: "a", name: "A" }, null);
      expect([store.getState().windows, store.getState().activeView]).toEqual([
        "one",
        "plan-ground",
      ]);
    }
  });
  test("two open pages keep the windows of two projects apart", () => {
    const storage = memoryStorage();
    const [one, two] = [createShellStore(storage), createShellStore(storage)];
    for (const s of [one, two]) s.getState().setNewScreen(true);
    one.getState().setProject({ id: "a", name: "A" }, null);
    two.getState().setProject({ id: "b", name: "B" }, null);
    one.getState().openView("section");
    two.getState().openView("elevation");
    const again = createShellStore(storage);
    again.getState().setNewScreen(true);
    again.getState().setProject({ id: "a", name: "A" }, null);
    expect(again.getState().activeView).toBe("section");
  });
  test("each of the four windows has a view that is there, and no two the same", () => {
    const store = createShellStore(memoryStorage());
    const s = store.getState();
    s.setNewScreen(true);
    const views = ["0", "1"].map((n) => ({
      key: `elevation.${n}`,
      kind: "elevation" as const,
      name: `Elevation ${n}`,
    }));
    useViews.setState({ list: views });
    store.setState({
      four: [
        { kind: "plan" },
        { kind: "elevation", key: "elevation.north" },
        { kind: "elevation", key: "elevation.south" },
        { kind: "section" },
      ],
    });
    s.runScreenAction("windows.four");
    expect(store.getState().four.map((w) => w.key)).toEqual([
      undefined,
      "elevation.0",
      "elevation.1",
      undefined,
    ]);
    // An empty section asked for in another window changes places too.
    s.showInQuarter(1, { kind: "section" });
    expect(store.getState().four.map((w) => w.kind)).toEqual([
      "plan",
      "section",
      "elevation",
      "elevation",
    ]);
    useViews.setState({ list: [] });
  });
  test("come back with the project on the new screen, and another opens on the plan", () => {
    const store = createShellStore(memoryStorage());
    const s = store.getState();
    s.setNewScreen(true);
    s.setProject({ id: "a", name: "A" }, null);
    s.setDrawn("elevation", "elevation.2");
    s.openView("elevation");
    s.setWindows("four");
    s.setProject({ id: "b", name: "B" }, null);
    const b = store.getState();
    expect([b.windows, b.activeView, b.drawn.elevation]).toEqual(["one", "plan-ground", null]);
    s.setProject({ id: "a", name: "A" }, null);
    const a = store.getState();
    expect([a.windows, a.drawn.elevation]).toEqual(["four", "elevation.2"]);
  });
  test("an elevation gives its place to the plan on the present screen", () => {
    const store = createShellStore(memoryStorage());
    const s = store.getState();
    s.setNewScreen(true);
    s.setWindows("one");
    s.openView("elevation");
    s.setNewScreen(false);
    expect(store.getState().views).not.toContain("elevation");
    expect(store.getState().activeView).toBe("plan-ground");
  });
});

test("B0.26 F49: over the Programme alone, the parameters of the drawing do not stand", () => {
  const panels = { left: { open: false } } as ShellState["panels"];
  const at = { newScreen: true, narrow: false, selection: "a", front: "left", panels } as const;
  expect(parametersShown({ ...at, windows: "one", activeView: "plan-ground" })).toBe(true);
  expect(parametersShown({ ...at, windows: "one", activeView: "programme" })).toBe(false);
  expect(parametersShown({ ...at, windows: "two", activeView: "programme" })).toBe(true);
});
