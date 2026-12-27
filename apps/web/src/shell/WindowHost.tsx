/**
 * The windows on the model: plan alone, 3D alone, or both side by side; and the Programme's
 * window, in the 3D window's place while it is open (B0.18 F7). Each window has a slot
 * that a later module fills (the plan canvas, T17; the 3D view, T19) and a control bar at its
 * foot. Until then a window shows its neutral ground.
 */
import { Empty } from "../design/parts.js";
import { useRef, useSyncExternalStore, type ReactNode } from "react";
import { AnnotationSwitch } from "../annotations/AnnotationSwitch.js";
import { scaleBus } from "../concept-canvas/scaleBus.js";
import { Button } from "../design/controls.js";
import { formatScale } from "../format.js";
import { usePlanning } from "../planning/store.js";
import { useFrameSizes } from "./frame/measure.js";
import { WindowHead } from "./frame/WindowHead.js";
import { ProgrammeView } from "./ProgrammeView.js";
import { shownViews, VIEWS, type Quarter, type ViewId, type WindowKind } from "./store.js";
import { useLook, WindowKey } from "../views/look.js";
import { planOf, useViews } from "../views/store.js";
import { useInsets } from "./useInsets.js";
import { shellStore, useShell } from "./useShell.js";

/** What other modules draw inside the windows. */
export interface WindowSlots {
  plan?: ReactNode;
  "3d"?: ReactNode;
  elevation?: ReactNode;
  section?: ReactNode;
}

const THREE_D = "3D, from the south-east";

/**
 * The level the plan shows: the one chosen in the Level list, by the name the model gives it
 * ("block, level"); until one is chosen, the ground, which the plan then shows (B0.18 R38).
 */
export function usePlanLevel(): string {
  const newScreen = useShell((s) => s.newScreen);
  const chosen = usePlanning((s) => s.choice.level);
  const label = usePlanning((s) => s.levels.find((l) => l.id === chosen)?.label ?? "Ground");
  // The new screen names a plan as the list of views does: one plan for a level of every element.
  const view = useViews((s) => planOf(s.list, chosen)?.name);
  return newScreen ? (view ?? label) : label;
}
const names = { "3d": THREE_D, elevation: "Elevation", section: "Section" };
const STYLE_NAMES = { shaded: "Shaded", wireframe: "Wireframe" } as const;

/** The plan window's drawing scale, from its camera; nothing until the plan is drawn. */
function PlanScale() {
  const n = useSyncExternalStore(scaleBus.subscribe, scaleBus.get);
  return n === null ? null : (
    <span className="window-reading" data-plan-scale>
      {formatScale(n)}
    </span>
  );
}

/** What React knows a window by: its view, so that one that changes place is not built again;
 * where two show the same, also its place. */
const named = (four: Quarter[], i: number) => {
  const of = (w?: Quarter) => `${w?.kind ?? ""} ${w?.key ?? ""}`;
  const name = of(four[i]);
  return four.findIndex((w) => of(w) === name) === i ? name : `${name} ${String(i)}`;
};

export function WindowHost({ slots }: { slots: WindowSlots }) {
  const views = useShell((s) => s.views);
  const windows = useShell((s) => s.windows);
  // What the comparison covers takes no keyboard.
  const comparing = useShell((s) => s.comparing);
  const active = useShell((s) => s.activeView);
  const four = useShell((s) => s.four);
  const at = useShell((s) => s.at);
  const full = useShell((s) => s.full);
  const { phone } = useFrameSizes();
  const shown = shownViews({ views, windows, activeView: active });
  if (windows === "four") {
    // A phone shows one at a time (R8).
    const alone = full || phone;
    return (
      <main className="windows" inert={comparing} data-four={!alone}>
        {four.map((w, i) =>
          alone && i !== at ? null : (
            <WindowKey key={named(four, i)} value={w.key ?? null}>
              <Window
                view={
                  w.kind === "plan" ? "plan-ground" : w.kind === "3d" ? "3d-south-east" : w.kind
                }
                kind={w.kind}
                first={i % 2 === 0}
                active={i === at}
                quarter={i}
              >
                {slots[w.kind]}
              </Window>
            </WindowKey>
          ),
        )}
      </main>
    );
  }
  return (
    <main className="windows" inert={comparing}>
      {shown.length === 0 && <Empty>No view is open. Open one from the Project browser.</Empty>}
      {shown.map((view, i) => {
        const kind = VIEWS[view].kind;
        return kind === "programme" ? (
          <ProgrammeWindow
            key={view}
            view={view}
            first={i === 0}
            alone={shown.length === 1}
            active={view === active}
          />
        ) : (
          <Window key={view} view={view} kind={kind} first={i === 0} active={view === active}>
            {slots[kind]}
          </Window>
        );
      })}
    </main>
  );
}

/** The Programme's window. Alone on the screen, its tables keep clear of the panels at both
 * sides; beside the plan they have the window's full width (D-130). */
function ProgrammeWindow(p: { view: ViewId; first: boolean; alone: boolean; active: boolean }) {
  const root = useRef<HTMLElement>(null);
  useInsets(root);
  return (
    <section
      ref={root}
      className={`window window-programme${p.first ? " is-first" : ""}${p.alone ? " is-alone" : ""}`}
      aria-label="Programme"
      data-window="programme"
      data-active={p.active}
      onPointerDown={() => {
        shellStore.getState().chooseView(p.view);
      }}
    >
      <ProgrammeView />
    </section>
  );
}

function Window(p: {
  view: ViewId;
  kind: WindowKind;
  first: boolean;
  active: boolean;
  /** Which of the four windows it is. */
  quarter?: number;
  children: ReactNode;
}) {
  const kind = p.kind;
  const root = useRef<HTMLElement>(null);
  useInsets(root);
  const { style, view: open } = useLook(kind);
  const snap = useShell((s) => s.snap);
  const level = usePlanLevel();
  const view = kind === "elevation" || kind === "section" ? open?.name : undefined;
  // The new screen has these controls once, in its foot.
  const newScreen = useShell((x) => x.newScreen);
  const s = shellStore.getState();
  const later = (label: string, phase: string) => (
    <Button tone="quiet" later={phase}>
      {label}
    </Button>
  );
  return (
    <section
      ref={root}
      className={`window window-${kind === "3d" ? "three" : kind}${p.first ? " is-first" : ""}`}
      aria-label={view ?? (kind === "plan" ? `Plan, ${level}` : names[kind])}
      data-window={kind}
      data-style={style}
      data-active={p.active}
      onPointerDown={() => {
        if (p.quarter === undefined) s.chooseView(p.view);
        else if (!p.active) shellStore.getState().chooseQuarter(p.quarter);
      }}
    >
      {p.quarter !== undefined && (
        <WindowHead at={p.quarter} name={kind === "plan" ? level : (view ?? names[kind])} />
      )}
      <div className="window-slot" data-slot={kind}>
        {p.children}
      </div>
      {!newScreen && (
        <div
          className="window-bar"
          role="toolbar"
          aria-label={`${kind === "3d" ? "3D" : "Plan"} view controls`}
        >
          {kind === "plan" && <PlanScale />}
          {kind === "plan" && (
            <span className="window-reading" data-plan-level>
              {level}
            </span>
          )}
          <Button
            tone="quiet"
            label={`Visual style: ${STYLE_NAMES[style]}`}
            onClick={() => {
              s.setStyle(kind, style === "shaded" ? "wireframe" : "shaded");
            }}
          >
            {STYLE_NAMES[style]}
          </Button>
          <Button
            tone="quiet"
            label="Fit"
            onClick={() => {
              s.fitView(kind);
            }}
          >
            Fit
          </Button>
          {kind === "plan" && (
            <Button
              tone="quiet"
              pressed={snap}
              label="Snap"
              onClick={() => {
                s.setSnap(!snap);
              }}
            >
              {snap ? "Snap on" : "Snap off"}
            </Button>
          )}
          {kind === "plan" && <AnnotationSwitch />}
          {kind === "plan" && later("Detail", "B2")}
          {kind === "3d" && <span className="window-reading">All levels</span>}
          {kind === "3d" && later("Sun", "B1")}
          {kind === "3d" && later("Section box", "B3")}
        </div>
      )}
    </section>
  );
}
