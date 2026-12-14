/**
 * The docked panels (D-040, D-045, D-121 item 4): on the left one panel with the tabs Project
 * browser, Layers and Properties, and Figures below it when asked for; on the right the place of
 * Arcazar AI; the command line at the bottom.
 */
import { Panel, type GripCorner } from "../design/Panel.js";
import { Tabs } from "../design/Tabs.js";
import { AiPlace } from "../panels/AiPlace.js";
import { CommandLine, type ActionLog } from "../panels/CommandLine.js";
import { FigureLimits, Figures } from "../panels/Figures.js";
import { Layers } from "../panels/Layers.js";
import { ProjectBrowser } from "../panels/ProjectBrowser.js";
import { ElementsPanel } from "../elements/ElementsPanel.js";
import { SelectionProperties } from "../panels/SelectionProperties.js";
import { PanelBoundary } from "../panels/PanelBoundary.js";
import { ChecksPanel } from "../planning/ChecksPanel.js";
import { usePlanning } from "../planning/store.js";
import { ProgrammePanel } from "../programme/ProgrammePanel.js";
import { isOff } from "./switches.js";
import type { LeftTab, PanelId, ProgrammeTab } from "./store.js";
import { shellStore, useShell } from "./useShell.js";

const TITLES: Record<Exclude<PanelId, "left">, string> = {
  figures: "Figures",
  ai: "Arcazar AI",
  commandLine: "Command line",
  programme: "Programme",
  planning: "Planning checks",
};

const LEFT_TITLES: Record<LeftTab, string> = {
  browser: "Project browser",
  layers: "Layers",
  properties: "Properties",
};

export function Docks({ actionLog }: { actionLog: ActionLog }) {
  const panels = useShell((s) => s.panels);
  const leftTab = useShell((s) => s.leftTab);
  const propertiesTab = useShell((s) => s.propertiesTab);
  const programmeTab = useShell((s) => s.programmeTab);
  const rooms = usePlanning((p) => p.spaces.length);
  const s = shellStore.getState();
  const frame = (id: PanelId, title: string, grip: GripCorner) => ({
    id,
    title,
    grip,
    className: `dock-${id}`,
    minimised: panels[id].minimised,
    ...(id === "commandLine" ? {} : { width: panels[id].width }),
    ...(panels[id].height === undefined ? {} : { height: panels[id].height }),
    onMinimise: () => {
      s.minimise(id);
    },
    onClose: () => {
      s.close(id);
    },
    onResize: (w: number, h: number) => {
      s.resize(id, w, h);
    },
  });
  const leftTitle = LEFT_TITLES[leftTab];
  return (
    <>
      {panels.left.open && (
        <Panel
          {...frame("left", leftTitle, "bottom-right")}
          heading={
            <Tabs
              kind="head"
              label="Left panel"
              selected={leftTab}
              onSelect={(id) => {
                s.setLeftTab(id as LeftTab);
              }}
              items={[
                { id: "browser", label: "Project browser" },
                {
                  id: "layers",
                  label: "Layers",
                  control:
                    "panels.layers.the-tree-of-section-7-1-three-deep-with-show-and-hide-solo-set-and-all",
                },
                { id: "properties", label: "Properties" },
              ]}
            />
          }
        >
          {leftTab === "browser" && <ProjectBrowser />}
          {leftTab === "layers" && <Layers />}
          {leftTab === "properties" && (
            // The Properties panel of `web.properties`, moved as a whole into the left dock.
            <div data-panel="properties" aria-label="Properties" className="dock-properties">
              <Tabs
                kind="head"
                label="Properties panel"
                selected={propertiesTab}
                onSelect={(id) => {
                  s.setPropertiesTab(id as "values" | "elements");
                }}
                items={[
                  {
                    id: "values",
                    label: "Properties",
                    control:
                      "panels.properties.the-selected-object-s-values-each-editable-where-the-core-allows",
                  },
                  // B0.11 D2 (D-098): the Elements table, a part of the Properties panel.
                  { id: "elements", label: "Elements" },
                ]}
              />
              {propertiesTab === "values" ? <SelectionProperties /> : <ElementsPanel />}
            </div>
          )}
        </Panel>
      )}
      {panels.figures.open && (
        <Panel {...frame("figures", TITLES.figures, "top-right")} actions={<FigureLimits />}>
          <Figures />
        </Panel>
      )}
      {panels.ai.open && (
        <Panel {...frame("ai", TITLES.ai, "top-left")}>
          <AiPlace />
        </Panel>
      )}
      {/* B0.12 module E: the Programme panel, in its own boundary, and off with its switch. */}
      {panels.programme.open && !isOff("web.programme") && (
        <Panel
          {...frame("programme", TITLES.programme, "bottom-left")}
          heading={
            <Tabs
              kind="head"
              label="Programme panel"
              selected={programmeTab}
              onSelect={(id) => {
                s.setProgrammeTab(id as ProgrammeTab);
              }}
              items={[
                { id: "schedule", label: "Area schedule" },
                { id: "rooms", label: "Room list" },
                { id: "targets", label: "Area targets" },
                { id: "matrix", label: "Adjacency matrix" },
              ]}
            />
          }
        >
          <PanelBoundary
            code="web.programme.failed"
            message="This panel stopped working."
            showError
          >
            <ProgrammePanel tab={programmeTab} />
          </PanelBoundary>
        </Panel>
      )}
      {/* B0.12 module F: the planning checks, while rooms are drawn; off with its switch. */}
      {panels.planning.open && rooms > 0 && !isOff("web.planning") && (
        <Panel {...frame("planning", TITLES.planning, "top-left")}>
          <PanelBoundary code="web.planning.failed" message="This panel stopped working." showError>
            <ChecksPanel />
          </PanelBoundary>
        </Panel>
      )}
      {panels.commandLine.open && (
        <Panel {...frame("commandLine", TITLES.commandLine, "top-right")}>
          <CommandLine
            log={actionLog}
            onSelect={(id) => {
              s.select(id);
            }}
          />
        </Panel>
      )}
    </>
  );
}
