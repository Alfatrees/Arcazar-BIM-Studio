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
import { ProgrammeView } from "./ProgrammeView.js";
import { shownViews, VIEWS, type ViewId, type WindowKind } from "./store.js";
import { useInsets } from "./useInsets.js";
import { shellStore, useShell } from "./useShell.js";

/** What other modules draw inside the windows. */
export interface WindowSlots {
  plan?: ReactNode;
  "3d"?: ReactNode;
}

const THREE_D = "3D, from the south-east";

/**
 * The level the plan shows: the one chosen in the Level list, by the name the model gives it
 * ("block, level"); until one is chosen, the ground, which the plan then shows (B0.18 R38).
 */
export function usePlanLevel(): string {
  return usePlanning((s) => s.levels.find((l) => l.id === s.choice.level)?.label ?? "Ground");
}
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

export function WindowHost({ slots }: { slots: WindowSlots }) {
  const views = useShell((s) => s.views);
  const windows = useShell((s) => s.windows);
  // What the comparison covers takes no keyboard.
  const comparing = useShell((s) => s.comparing);
  const active = useShell((s) => s.activeView);
  const shown = shownViews({ views, windows, activeView: active });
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
  children: ReactNode;
}) {
  const kind = p.kind;
  const root = useRef<HTMLElement>(null);
  useInsets(root);
  const style = useShell((s) => s.styles[kind]);
  const snap = useShell((s) => s.snap);
  const level = usePlanLevel();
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
      className={`window window-${kind === "3d" ? "three" : "plan"}${p.first ? " is-first" : ""}`}
      aria-label={kind === "plan" ? `Plan, ${level}` : THREE_D}
      data-window={kind}
      data-style={style}
      data-active={p.active}
      onPointerDown={() => {
        s.chooseView(p.view);
      }}
    >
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
