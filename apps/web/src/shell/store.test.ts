/**
 * The screen state of the workspace (B0.5 T8): panels, themes, visual styles, screen states and
 * open views. Checks R22 and R23 at the level of the state; the browser tests check the screen.
 */
import { describe, expect, test } from "vitest";
import { controls, laterOf } from "./commands.js";
import { createShellStore, PANEL_LIMITS, shownViews } from "./store.js";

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

describe("themes and visual styles (R23)", () => {
  test("dark is the default theme, and both windows start shaded", () => {
    const s = createShellStore(memoryStorage()).getState();
    expect(s.theme).toBe("dark");
    expect(s.styles).toEqual({ plan: "shaded", "3d": "shaded" });
  });

  test("the theme and each window's visual style are remembered across a reload", () => {
    const storage = memoryStorage();
    const first = createShellStore(storage);
    first.getState().setTheme("light");
    first.getState().setStyle("3d", "wireframe");
    const reloaded = createShellStore(storage).getState();
    expect(reloaded.theme).toBe("light");
    expect(reloaded.styles).toEqual({ plan: "shaded", "3d": "wireframe" });
  });

  test("choosing the wireframe theme draws both windows as wireframe", () => {
    const store = createShellStore(memoryStorage());
    store.getState().setTheme("wireframe");
    expect(store.getState().styles).toEqual({ plan: "wireframe", "3d": "wireframe" });
  });

  test("density and reduced motion are remembered; units are the project's, not the shell's", () => {
    const storage = memoryStorage();
    const first = createShellStore(storage).getState();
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
    const { panels, leftTab } = createShellStore(memoryStorage()).getState();
    expect(panels.left.open && leftTab === "browser").toBe(true);
    expect(panels.figures.open).toBe(false);
    expect(panels.ai.open).toBe(true);
    expect(panels.commandLine.open).toBe(false);
  });

  test("a panel button closes its open panel and reopens it, not minimised", () => {
    const store = createShellStore(memoryStorage());
    store.getState().minimise("ai");
    expect(store.getState().panels.ai.minimised).toBe(true);
    store.getState().pressPanelButton("ai");
    expect(store.getState().panels.ai.open).toBe(false);
    store.getState().pressPanelButton("ai");
    expect(store.getState().panels.ai).toMatchObject({ open: true, minimised: false });
  });

  test("the Properties button opens the left dock on its tab, lit; a second press closes it", () => {
    const store = createShellStore(memoryStorage());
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
    const store = createShellStore(memoryStorage());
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
    const store = createShellStore(memoryStorage());
    expect(store.getState().isLit("browser")).toBe(true);
    expect(store.getState().isLit("layers")).toBe(false);
    store.getState().pressPanelButton("figures");
    expect(store.getState().isLit("figures")).toBe(true);
    store.getState().close("figures");
    expect(store.getState().isLit("figures")).toBe(false);
  });

  test("resizing keeps a panel inside its limits", () => {
    const store = createShellStore(memoryStorage());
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
    const store = createShellStore(memoryStorage());
    store.getState().toggleCollapsed();
    expect(store.getState().screen).toBe("collapsed");
    store.getState().toggleCollapsed();
    expect(store.getState().screen).toBe("open");
    store.getState().setScreen("viewOnly");
    expect(store.getState().screen).toBe("viewOnly");
    store.getState().setScreen("open");
    expect(store.getState().screen).toBe("open");
  });

  test("the plan and the 3D view are open side by side at the start", () => {
    const s = createShellStore(memoryStorage()).getState();
    expect(s.views).toEqual(["plan-ground", "3d-south-east"]);
    expect(s.windows).toBe("two");
  });

  test("closing a view's tab closes it; opening brings it back", () => {
    const store = createShellStore(memoryStorage());
    store.getState().closeView("3d-south-east");
    expect(store.getState().views).toEqual(["plan-ground"]);
    store.getState().openView("3d-south-east");
    expect(store.getState().views).toEqual(["plan-ground", "3d-south-east"]);
    expect(store.getState().activeView).toBe("3d-south-east");
  });
});

describe("the Programme as a view (B0.18 T22, F7, D-130)", () => {
  test("a Program tool opens it in the 3D window's place; closing it brings the 3D view back", () => {
    const store = createShellStore(memoryStorage());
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
    const store = createShellStore(memoryStorage());
    store.getState().runScreenAction("programme.schedule");
    expect(shown(store)).toEqual(["plan-ground", "programme"]);
  });

  test("3D then plan: the Programme takes the 3D view's window, not the plan's", () => {
    const store = createShellStore(memoryStorage());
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
    const store = createShellStore(memoryStorage());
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
      const store = createShellStore(memoryStorage());
      store.getState().runScreenAction("programme.rooms");
      act(store);
      expect(store.getState().views).not.toContain("programme");
      expect(shown(store)).toEqual(["plan-ground", "3d-south-east"]);
    }
  });

  test("the ribbon's visual style, with the Programme chosen, closes it and styles the 3D view", () => {
    for (const style of ["wireframe", "shaded"] as const) {
      const store = createShellStore(memoryStorage());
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
      const store = createShellStore(memoryStorage());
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
    const store = createShellStore(memoryStorage());
    store.getState().runScreenAction("windows.one");
    store.getState().runScreenAction("programme.rooms");
    expect(shown(store)).toEqual(["programme"]);
    store.getState().runScreenAction("windows.two");
    expect(shown(store)).toEqual(["plan-ground", "programme"]);
    expect(store.getState().activeView).toBe("plan-ground");
  });

  test("in One window, closing the Programme returns to the view shown before it", () => {
    for (const before of ["plan-ground", "3d-south-east"] as const) {
      const store = createShellStore(memoryStorage());
      store.getState().runScreenAction("windows.one");
      store.getState().chooseView(before);
      store.getState().runScreenAction("programme.matrix");
      expect(shown(store)).toEqual(["programme"]);
      store.getState().closeView("programme");
      expect(shown(store)).toEqual([before]);
    }
  });

  test("a project switch closes the Programme", () => {
    const store = createShellStore(memoryStorage());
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
    const store = createShellStore(memoryStorage());
    const later = controls.filter((c) => laterOf(c) !== undefined);
    expect(later.length).toBeGreaterThan(100);
    const before = JSON.stringify(store.getState());
    for (const control of later) store.getState().use(control);
    expect(JSON.stringify(store.getState())).toBe(before);
  });

  test("using a working tool makes it the active tool and shows its prompt", () => {
    const store = createShellStore(memoryStorage());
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
    const store = createShellStore(memoryStorage());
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
    const store = createShellStore(memoryStorage());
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
    const store = createShellStore(memoryStorage());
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
    const store = createShellStore(memoryStorage());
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

  test("opening another project lets undo and redo go again (B0.18 T22)", () => {
    const store = createShellStore(memoryStorage());
    store.getState().hold("plan", "the room is still being placed");
    store.getState().setProject({ id: "q", name: "A2" }, null);
    expect(store.getState().held).toBeNull();
    store.getState().use(undo());
    expect(store.getState().status).toBe("Nothing to undo.");
  });

  test("selecting an object names it, and a new project starts with nothing selected", () => {
    const store = createShellStore(memoryStorage());
    store.getState().select("0193b500000070008000000000000001");
    expect(store.getState().selection).toBe("0193b500000070008000000000000001");
    expect(store.getState().status).toBe("Selected 0193b500000070008000000000000001.");
    store.getState().setProject({ id: "q", name: "A2" }, null);
    expect(store.getState().selection).toBeNull();
  });

  test("the save state says how many changes wait to be sent", () => {
    const store = createShellStore(memoryStorage());
    store.getState().setLink({ connection: "offline", unsent: 3 });
    store.getState().runScreenAction("project.saveState");
    expect(store.getState().status).toBe("3 changes wait to be sent to the server.");
    store.getState().setLink({ connection: "online", unsent: 0 });
    store.getState().runScreenAction("project.saveState");
    expect(store.getState().status).toBe("All changes are saved.");
  });

  test("open, new and recent project open the Projects menu", () => {
    const store = createShellStore(memoryStorage());
    for (const action of ["project.open", "project.new", "project.recent"] as const) {
      store.getState().setMenu(null);
      store.getState().runScreenAction(action);
      expect(store.getState().menu).toBe("projects");
    }
  });
});

describe("layers and fitting (B0.5 T17, T20)", () => {
  test("ticking a layer switches the panel to the ticked set; solo and all keep the ticks", () => {
    const store = createShellStore(memoryStorage());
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
    const store = createShellStore(memoryStorage());
    store.getState().fitView("plan");
    store.getState().fitView("plan");
    store.getState().fitView("3d");
    expect(store.getState().fits).toEqual({ plan: 2, "3d": 1 });
  });
});
