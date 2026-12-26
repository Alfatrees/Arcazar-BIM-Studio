/**
 * The one layout of the panels (B0.23 R13; D-172 item 5, D-176 item 2). Three columns stand side
 * by side: on the left the browser, layers and properties in one panel, an open site tool, the
 * planning checks and Figures; on the right Rules, Reports and Issues in one panel, above Arcazar AI;
 * between them, at the foot, the command line. Panels share their column's height and scroll
 * inside, so none can cover another. The Programme is a view, not a panel (B0.18 F7).
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Panel, type GripCorner } from "../design/Panel.js";
import { Tabs } from "../design/Tabs.js";
import { useAi } from "../agents/store.js";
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
import { IssuesData } from "../issues/IssuesData.js";
import { useIssuesServer } from "../issues/issuesContext.js";
import { IssuesPanel } from "../issues/IssuesPanel.js";
import { useIssues } from "../issues/store.js";
import { useSnapshot } from "../state/modelContext.js";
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
  issues: "Issues",
};

const LEFT_TITLES: Record<LeftTab, string> = {
  browser: "Project browser",
  layers: "Layers",
  properties: "Properties",
};

/** A side's width as chosen. Where the window has no room for it, it gives way, down to its usual
 * width and no further (`shell.css`, the middle column). */
const sideWidth = (width: number, side: "left" | "right") => ({
  width,
  minWidth: `min(${String(width)}px, var(--column-${side}))`,
});

type Check = "rules" | "reports" | "issues";

/** Rules, Reports and Issues, one shown at a time. One that was opened stays behind the others, so
 * a value half typed in it is still there when its tab is chosen again (D-180 item 2). */
function Checks({ shown }: { shown: Check }) {
  const [opened, setOpened] = useState({ rules: false, reports: false, issues: false });
  const revision = useSnapshot()?.revision;
  if (!opened[shown]) setOpened({ ...opened, [shown]: true });
  return (
    <>
      {(opened.rules || shown === "rules") && !isOff("web.rules") && (
        <div hidden={shown !== "rules"}>
          <PanelBoundary code="web.rules.failed" message="This panel stopped working." showError>
            <RulesPanel />
          </PanelBoundary>
        </div>
      )}
      {(opened.reports || shown === "reports") && (
        <div hidden={shown !== "reports"}>
          {/* Switched off, the Reports panel says so in place of its button (B0.8 module E). */}
          <PanelBoundary
            code="web.reports.panel_failed"
            message="This panel stopped working."
            showError
          >
            <ReportsPanel />
          </PanelBoundary>
        </div>
      )}
      {(opened.issues || shown === "issues") && (
        <div hidden={shown !== "issues"}>
          <PanelBoundary
            code="web.issues.panel_failed"
            message="This panel stopped working."
            showError
          >
            <IssuesPanel revision={revision} shown={shown === "issues"} />
          </PanelBoundary>
        </div>
      )}
    </>
  );
}

interface DocksProps {
  actionLog: ActionLog;
  /** The new screen's line with what the tool in hand asks for, over the command line. */
  cue?: ReactNode;
  children?: ReactNode;
}

export function Docks({ actionLog, cue, children }: DocksProps) {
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
  const narrow = useShell((x) => x.narrow);
  const side = useShell((x) => x.side);
  const comparing = useShell((x) => x.comparing);
  const checks: Check | null =
    panels.rules.open && !isOff("web.rules")
      ? "rules"
      : panels.issues.open
        ? "issues"
        : panels.reports.open
          ? "reports"
          : null;
  const issues = useIssuesServer();
  /** The project on the screen: an answer about another one is dropped. */
  const here = useRef(issues);
  useEffect(() => {
    here.current = issues;
    return () => {
      here.current = null;
    };
  }, [issues]);
  const leftTitle = LEFT_TITLES[leftTab];
  return (
    <div className="docks">
      {/* The rule results, read after every change for the panel, the envelope and the limits;
          off with its switch (B0.6 module J). */}
      {!isOff("web.rules") && (
        <PanelBoundary code="web.rules.failed" message="This panel stopped working." showError>
          <RulesData />
          <RulesOverlay3D />
        </PanelBoundary>
      )}
      <PanelBoundary code="web.issues.data_failed" quiet>
        <IssuesData />
      </PanelBoundary>
      <div
        className="dock-column dock-column-left"
        style={sideWidth(panels.left.width, "left")}
        hidden={comparing || (narrow && side !== "left")}
      >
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
                  { id: "browser", label: "Browser" },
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
        {children}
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
      {/* B0.23 R15: the agents' options side by side, drawn here by Arcazar AI. */}
      <div className="dock-compare-place" ref={useAi.getState().setPlace} hidden={!comparing} />
      <div className="dock-column dock-column-middle" hidden={comparing}>
        {cue}
        {panels.commandLine.open && (
          <Panel {...frame("commandLine", TITLES.commandLine, "top-right")}>
            <CommandLine
              log={actionLog}
              onSelect={(id) => {
                s.select(id);
              }}
              onRunIssues={(sequence) => {
                issues?.runOf(sequence).then(
                  (run) => {
                    if (here.current !== issues) return;
                    if (run === null) s.setStatus("Nothing is kept of this agent run.");
                    else useIssues.getState().ofRun(run);
                    s.runScreenAction("issues.ofRun");
                  },
                  (e: unknown) => {
                    if (here.current !== issues) return;
                    s.setStatus(e instanceof Error ? e.message : String(e));
                  },
                );
              }}
            />
          </Panel>
        )}
      </div>
      <div
        className="dock-column dock-column-right"
        style={sideWidth(panels.ai.width, "right")}
        hidden={narrow && side !== "right"}
      >
        {checks !== null && (
          <Panel
            {...frame(checks, TITLES[checks], "bottom-left")}
            heading={
              <Tabs
                kind="head"
                label="Rules, Reports and Issues"
                selected={checks}
                onSelect={(id) => {
                  if (id !== checks) s.runScreenAction(`panel.${id as Check}`);
                }}
                items={[
                  ...(isOff("web.rules") ? [] : [{ id: "rules", label: TITLES.rules }]),
                  { id: "reports", label: TITLES.reports },
                  { id: "issues", label: TITLES.issues },
                ]}
              />
            }
          >
            <Checks shown={checks} />
          </Panel>
        )}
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
      </div>
    </div>
  );
}
