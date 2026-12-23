/**
 * The docked panels (D-040, D-045, D-121 item 4): on the left one panel with the tabs Project
 * browser, Layers and Properties, and Figures below it when asked for; on the right the place of
 * Arcazar AI; the command line at the bottom. The Programme is a view, not a panel (B0.18 F7).
 */
import type { ReactNode } from "react";
import { Panel, type GripCorner } from "../design/Panel.js";
import { Tabs } from "../design/Tabs.js";
import { ArcazarAi } from "../agents/ArcazarAi.js";
import { CommandLine, type ActionLog } from "../panels/CommandLine.js";
import { FigureLimits, Figures } from "../panels/Figures.js";
import { Layers } from "../panels/Layers.js";
import { ProjectBrowser } from "../panels/ProjectBrowser.js";
import { ElementsPanel } from "../elements/ElementsPanel.js";
import { SelectionProperties } from "../panels/SelectionProperties.js";
import { PanelBoundary } from "../panels/PanelBoundary.js";
import { ChecksPanel } from "../planning/ChecksPanel.js";
import { usePlanning } from "../planning/store.js";
import { RuleLimits } from "../rules/RuleLimits.js";
import { RulesData } from "../rules/RulesData.js";
import { RulesOverlay3D } from "../rules/RulesOverlay3D.js";
import { RulesPanel } from "../rules/RulesPanel.js";
import { ReportsPanel } from "../reports/ReportsPanel.js";
import { isOff } from "./switches.js";
import type { LeftTab, PanelId } from "./store.js";
import { shellStore, useShell } from "./useShell.js";

const TITLES: Record<Exclude<PanelId, "left">, string> = {
  figures: "Figures",
  ai: "Arcazar AI",
  commandLine: "Command line",
  planning: "Planning checks",
  rules: "Rules",
  reports: "Reports",
};

const LEFT_TITLES: Record<LeftTab, string> = {
  browser: "Project browser",
  layers: "Layers",
  properties: "Properties",
};

export function Docks({ actionLog, children }: { actionLog: ActionLog; children?: ReactNode }) {
  const panels = useShell((s) => s.panels);
  const figureLimits = useShell((s) => s.figureLimits);
  const leftTab = useShell((s) => s.leftTab);
  const propertiesTab = useShell((s) => s.propertiesTab);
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
                kind="body"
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
      {/* The panels that open over the left dock, below its heading, in one column so none
          covers another (B0.18 F2, F8): other modules' panels at the top; the planning checks
          and Figures at the foot. */}
      {/* B0.6 module J: the rule results, read after every change for the panel, the envelope
          and the limits; off with its switch. */}
      {!isOff("web.rules") && (
        <PanelBoundary code="web.rules.failed" message="This panel stopped working." showError>
          <RulesData />
          <RulesOverlay3D />
        </PanelBoundary>
      )}
      <div className="dock-column">
        {children}
        {panels.rules.open && !isOff("web.rules") && (
          <Panel {...frame("rules", TITLES.rules, "top-right")}>
            <PanelBoundary code="web.rules.failed" message="This panel stopped working." showError>
              <RulesPanel />
            </PanelBoundary>
          </Panel>
        )}
        {/* B0.8 module E: the Reports panel. Switched off, it says so in place of its button. */}
        {panels.reports.open && (
          <Panel {...frame("reports", TITLES.reports, "top-right")}>
            <PanelBoundary
              code="web.reports.panel_failed"
              message="This panel stopped working."
              showError
            >
              <ReportsPanel />
            </PanelBoundary>
          </Panel>
        )}
        <div className="dock-column-foot">
          {/* B0.12 module F: the planning checks, while rooms are drawn; off with its switch. */}
          {panels.planning.open && rooms > 0 && !isOff("web.planning") && (
            <Panel {...frame("planning", TITLES.planning, "top-right")}>
              <PanelBoundary
                code="web.planning.failed"
                message="This panel stopped working."
                showError
              >
                <ChecksPanel />
              </PanelBoundary>
            </Panel>
          )}
          {panels.figures.open && (
            <Panel {...frame("figures", TITLES.figures, "top-right")} actions={<FigureLimits />}>
              <Figures />
              {figureLimits && !isOff("web.rules") && (
                <PanelBoundary
                  code="web.rules.limits_failed"
                  message="The limits stopped working."
                  showError
                >
                  <RuleLimits />
                </PanelBoundary>
              )}
            </Panel>
          )}
        </div>
      </div>
      {panels.ai.open && (
        <Panel {...frame("ai", TITLES.ai, "top-left")}>
          <PanelBoundary
            code="web.chat.panel_failed"
            message="This panel stopped working."
            showError
          >
            <ArcazarAi />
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
