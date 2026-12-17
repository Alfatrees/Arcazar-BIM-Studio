/**
 * The Programme as a view (B0.18 F7, D-130): its four tables in a window of their own, in the 3D
 * window's place while it is open, at the window's full width. Its tab in the status bar names
 * and closes it, as "Plan: Ground" is named and closed. Its own error boundary, and off with its
 * session switch (B0.12 module E).
 */
import { Tabs } from "../design/Tabs.js";
import { PanelBoundary } from "../panels/PanelBoundary.js";
import { ProgrammePanel } from "../programme/ProgrammePanel.js";
import { isOff } from "./switches.js";
import type { ProgrammeTab } from "./store.js";
import { shellStore, useShell } from "./useShell.js";

export function ProgrammeView() {
  const tab = useShell((s) => s.programmeTab);
  if (isOff("web.programme")) return null;
  return (
    // `data-panel` keeps the Programme's name for its tests; it lies in its own window, so the
    // plan's fit, which measures panels over the plan, never counts it.
    <section data-panel="programme" aria-label="Programme" className="programme-view">
      <div className="panel-head">
        <Tabs
          kind="head"
          label="Programme panel"
          selected={tab}
          onSelect={(id) => {
            shellStore.getState().setProgrammeTab(id as ProgrammeTab);
          }}
          items={[
            { id: "schedule", label: "Area schedule" },
            { id: "rooms", label: "Room list" },
            { id: "targets", label: "Area targets" },
            { id: "matrix", label: "Adjacency matrix" },
          ]}
        />
      </div>
      <div className="panel-body">
        <PanelBoundary code="web.programme.failed" message="This panel stopped working." showError>
          <ProgrammePanel tab={tab} />
        </PanelBoundary>
      </div>
    </section>
  );
}
