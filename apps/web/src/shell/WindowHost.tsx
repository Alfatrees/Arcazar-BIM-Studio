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
  const active = useShell((s) => s.activeView);
  const shown = shownViews({ views, windows, activeView: active });
  return (
    <main className="windows">
      {shown.length === 0 && <Empty>No view is open. Open one from the Project browser.</Empty>}
      {shown.map((view, i) => {
        const kind = VIEWS[view].kind;
        return kind === "programme" ? (
          <section
            key={view}
            className={`window window-programme${i === 0 ? " is-first" : ""}`}
            aria-label="Programme"
            data-window="programme"
            data-active={view === active}
            onPointerDown={() => {
              shellStore.getState().chooseView(view);
            }}
          >
            <ProgrammeView />
          </section>
        ) : (
          <Window key={view} view={view} kind={kind} first={i === 0} active={view === active}>
            {slots[kind]}
          </Window>
        );
      })}
    </main>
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
    </section>
  );
}
