/**
 * The Site panel (B0.5 module D): opens when a tool of the Site tab's Location or Plot group is
 * chosen (or File, Import a DXF plot; Manage, Location; Manage, Project information and units;
 * Concept, Import a DXF drawing), and shows that tool's form. It stands in the left column, under
 * the browser's tabs, which give up their room to it (B0.23 R13), clear of the plan where the map
 * is clicked (B0.18 F2).
 */
import { useEffect, useState } from "react";
import { Button } from "../design/controls.js";
import { Panel } from "../design/Panel.js";
import { PanelBoundary } from "../panels/PanelBoundary.js";
import { control } from "../shell/commands.js";
import { PANEL_LIMITS, shownViews } from "../shell/store.js";
import { shellStore, useShell } from "../shell/useShell.js";
import { DxfForm } from "./DxfForm.js";
import { MoveForm } from "./MoveForm.js";
import { CoordinatesForm, NorthForm, PinForm, SearchForm } from "./LocationForms.js";
import { ProjectInfoForm } from "./ProjectInfoForm.js";
import { useSite } from "./site.js";
import "./site.css";
import { SITE_TOOLS, type SiteTool } from "./tools.js";
import { TraceForm } from "./TraceForm.js";
import { EMPTY_TRACE } from "./trace.js";
import { TypedForm } from "./TypedForm.js";

function Form({ tool }: { tool: SiteTool }) {
  switch (tool) {
    case "search":
      return <SearchForm />;
    case "coordinates":
      return <CoordinatesForm />;
    case "pin":
      return <PinForm />;
    case "north":
      return <NorthForm />;
    case "trace":
      return <TraceForm />;
    case "sides_angles":
    case "bearings":
      return <TypedForm method={tool} />;
    case "dxf":
      return <DxfForm />;
    case "dxf_shape":
      return <DxfForm as="shape" />;
    case "move":
      return <MoveForm />;
    case "info":
      return <ProjectInfoForm />;
  }
}

/** On the new screen the form stands in the panel Site of the left edge (B0.24 R35). */
export function SitePanel() {
  const newScreen = useShell((s) => s.newScreen);
  const active = useShell((s) => s.activeTool);
  const tool = SITE_TOOLS[active ?? ""];
  const { setPreview, setTrace } = useSite();
  const [minimised, setMinimised] = useState(false);
  const [height, setHeight] = useState<number>();

  // A new tool starts clean: no preview and no trace left from the one before.
  useEffect(() => {
    setPreview(null);
    setTrace(EMPTY_TRACE);
    setMinimised(false);
    if (tool !== undefined) shellStore.getState().showSide("left");
    // Tools that click the map need the plan window on screen.
    if (tool === "pin" || tool === "trace") {
      const s = shellStore.getState();
      if (!shownViews(s).includes("plan-ground")) s.openView("plan-ground");
    }
  }, [tool, setPreview, setTrace]);

  if (tool === undefined || active === null) return null;
  const title = control(active).label;
  // A form that fails shows its message; the rest of the screen goes on (B0.19 R11).
  const form = (
    <PanelBoundary key={active} code="web.plot.failed" showError>
      <Form tool={tool} />
    </PanelBoundary>
  );
  if (newScreen)
    return (
      <section className="shelf-form" aria-label={title} data-site-form={tool}>
        <h3>{title}</h3>
        {form}
        <Button
          tone="quiet"
          onClick={() => {
            shellStore.getState().stopTool();
          }}
        >
          Leave {title}
        </Button>
      </section>
    );
  return (
    <Panel
      id="site"
      title={title}
      grip="bottom-right"
      className="dock-site"
      minimised={minimised}
      {...(height === undefined ? {} : { height })}
      onMinimise={() => {
        setMinimised(!minimised);
      }}
      onClose={() => {
        // With typed values not applied, closing asks first (B0.19, D-152 item 3).
        shellStore.getState().stopTool();
      }}
      onResize={(w, h) => {
        const { minHeight, maxHeight } = PANEL_LIMITS;
        setHeight(Math.min(maxHeight, Math.max(minHeight, Math.round(h))));
        // Its width is the side's.
        const { panels, resize } = shellStore.getState();
        resize("left", w, panels.left.height ?? minHeight);
      }}
    >
      {form}
    </Panel>
  );
}
