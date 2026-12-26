/**
 * The left edge of the new screen (B0.24 R16, R35): one panel at a time, over the drawing, which
 * stays where it is. A panel that was opened stays behind the others, so a value half typed in it
 * is still there when it is opened again (D-180 item 2).
 */
import { useState, type ReactNode } from "react";
import { Fold, PlannedRow } from "../../design/boxes.js";
import { Button } from "../../design/controls.js";
import type { IconName } from "../../design/icons.js";
import { Notice } from "../../design/parts.js";
import { SidePanel } from "../../design/SidePanel.js";
import { Tabs } from "../../design/Tabs.js";
import { ElementsPanel } from "../../elements/ElementsPanel.js";
import { IssuesPanel } from "../../issues/IssuesPanel.js";
import { CommandLine, type ActionLog } from "../../panels/CommandLine.js";
import { FigureLimits, Figures } from "../../panels/Figures.js";
import { Layers } from "../../panels/Layers.js";
import { PanelBoundary } from "../../panels/PanelBoundary.js";
import { SelectionProperties } from "../../panels/SelectionProperties.js";
import { ChecksPanel } from "../../planning/ChecksPanel.js";
import { usePlanning } from "../../planning/store.js";
import { SITE_TOOLS } from "../../plot-entry/tools.js";
import { ProgrammePanel } from "../../programme/ProgrammePanel.js";
import { ReportsPanel } from "../../reports/ReportsPanel.js";
import { RuleLimits } from "../../rules/RuleLimits.js";
import { RulesPanel } from "../../rules/RulesPanel.js";
import { useShownResults } from "../../rules/store.js";
import { verdict } from "../../rules/view.js";
import { useSnapshot } from "../../state/modelContext.js";
import { control, laterOf } from "../commands.js";
import { docksShown, PANEL_LIMITS, type ProgrammeTab, type ShelfId } from "../store.js";
import { isOff } from "../switches.js";
import { useRunIssues } from "../useRunIssues.js";
import { shellStore, useShell } from "../useShell.js";
import { escapeShelf, foldShelf, isOpen, panelBoxes } from "./panels.js";
import { SiteShelf } from "./SiteShelf.js";
import { ViewsPanel } from "./ViewsPanel.js";

/** Narrower, the rows of a panel would be cut. */
const LEAST = 280;

/** What a panel's own failure is reported under. */
const CODES: Record<ShelfId, string> = {
  site: "web.plot.panel_failed",
  views: "web.shell.views_failed",
  layers: "web.shell.layers_failed",
  elements: "web.elements.failed",
  rooms: "web.programme.failed",
  rules: "web.rules.failed",
  issues: "web.issues.panel_failed",
  reports: "web.reports.panel_failed",
  library: "web.shell.library_failed",
  activity: "web.shell.activity_failed",
};

function Planned({ ids }: { ids: [id: string, icon: IconName, label?: string][] }) {
  return ids.map(([id, icon, label]) => {
    const c = control(id);
    const later = laterOf(c);
    return later === undefined ? null : (
      <PlannedRow key={id} icon={icon} label={label ?? c.label} later={later} control={id} />
    );
  });
}

function Elements() {
  const tab = useShell((s) => s.propertiesTab);
  return (
    <div data-panel="properties" aria-label="Properties" className="dock-properties">
      <Tabs
        kind="body"
        label="Properties panel"
        selected={tab}
        onSelect={(id) => {
          shellStore.getState().setPropertiesTab(id as "values" | "elements");
        }}
        items={[
          {
            id: "values",
            label: "Properties",
            control:
              "panels.properties.the-selected-object-s-values-each-editable-where-the-core-allows",
          },
          { id: "elements", label: "Elements" },
        ]}
      />
      {tab === "values" ? <SelectionProperties /> : <ElementsPanel />}
    </div>
  );
}

const TABLES: { id: ProgrammeTab; label: string }[] = [
  { id: "targets", label: "Area targets" },
  { id: "rooms", label: "Room list" },
  { id: "schedule", label: "Area schedule" },
  { id: "matrix", label: "Adjacency matrix" },
];

function Rooms() {
  const tab = useShell((s) => s.programmeTab);
  return (
    <>
      <Tabs
        kind="body"
        label="Rooms panel"
        selected={tab}
        onSelect={(id) => {
          shellStore.getState().setProgrammeTab(id as ProgrammeTab);
        }}
        items={TABLES}
      />
      <ProgrammePanel tab={tab} />
      <Button
        className="shelf-last"
        onClick={() => {
          const s = shellStore.getState();
          s.close("left");
          s.runScreenAction(`programme.${tab}`);
        }}
      >
        Show these tables in a window
      </Button>
    </>
  );
}

function Verdict() {
  const results = useShownResults();
  if (results === null) return null;
  const { broken, says } = verdict(results);
  return (
    <Notice tone={broken ? "warn" : "plain"} data-verdict={broken ? "broken" : "kept"}>
      <strong>{says}.</strong>
    </Notice>
  );
}

function FiguresPart() {
  const limits = useShell((s) => s.figureLimits);
  const [open, setOpen] = useState(true);
  return (
    <Fold
      title="Figures"
      open={open}
      onToggle={() => {
        setOpen(!open);
      }}
    >
      <Figures />
      {!isOff("web.rules") && (
        <div className="shelf-switch">
          <span>Limits from the rule sheet</span>
          <FigureLimits />
        </div>
      )}
      {limits && !isOff("web.rules") && (
        <PanelBoundary
          code="web.rules.limits_failed"
          message="The limits stopped working."
          showError
        >
          <RuleLimits />
        </PanelBoundary>
      )}
    </Fold>
  );
}

function Rules() {
  if (isOff("web.rules")) return <FiguresPart />;
  return (
    <>
      <Verdict />
      <RulesPanel site={false}>
        <FiguresPart />
      </RulesPanel>
    </>
  );
}

function Issues({ shown }: { shown: boolean }) {
  const revision = useSnapshot()?.revision;
  const rooms = usePlanning((p) => p.spaces.length);
  const found = usePlanning((p) => p.conflicts.length + p.findings.length);
  const [open, setOpen] = useState(true);
  return (
    <>
      {rooms > 0 && !isOff("web.planning") && (
        <Fold
          title="Checks of the rooms"
          note={found === 0 ? "none" : String(found)}
          open={open}
          onToggle={() => {
            setOpen(!open);
          }}
        >
          <PanelBoundary code="web.planning.failed" message="This panel stopped working." showError>
            <ChecksPanel />
          </PanelBoundary>
        </Fold>
      )}
      <IssuesPanel revision={revision} shown={shown} />
    </>
  );
}

function Library() {
  return (
    <>
      <p className="panel-note">
        Things to use again in every project. None of them is built yet; each says when it comes.
      </p>
      <Planned
        ids={[
          ["manage.manage.materials-and-types", "styles"],
          ["render.render.materials", "materials", "Materials for renders"],
          ["manage.manage.office-template", "template"],
          ["file.project.templates", "template", "Project templates"],
        ]}
      />
    </>
  );
}

function Activity({ log }: { log: ActionLog }) {
  const runIssues = useRunIssues();
  return (
    <>
      <CommandLine
        log={log}
        onSelect={(id) => {
          shellStore.getState().select(id);
        }}
        onRunIssues={runIssues}
      />
      <Planned ids={[["file.versions.version-history-and-named-versions", "versions"]]} />
    </>
  );
}

interface ShelfProps {
  actionLog: ActionLog;
  /** The form of the site tool in hand (`plot-entry/SitePanel.tsx`). */
  site: ReactNode;
}

export function Shelf({ actionLog, site }: ShelfProps) {
  const shelf = useShell((s) => s.shelf);
  const open = useShell((s) => docksShown(s) && isOpen(s, s.shelf));
  const width = useShell((s) => s.panels.left.width);
  const [opened, setOpened] = useState<ShelfId[]>([]);
  if (open && !opened.includes(shelf)) setOpened([...opened, shelf]);
  const title = panelBoxes().find((b) => b.id === shelf)?.word ?? "";
  const s = shellStore.getState();
  const content = (id: ShelfId) => {
    switch (id) {
      case "site":
        return <SiteShelf form={site} shown={open && shelf === "site"} />;
      case "views":
        return <ViewsPanel />;
      case "layers":
        return <Layers />;
      case "elements":
        return <Elements />;
      case "rooms":
        return <Rooms />;
      case "rules":
        return <Rules />;
      case "issues":
        return <Issues shown={open && shelf === "issues"} />;
      case "reports":
        return <ReportsPanel />;
      case "library":
        return <Library />;
      case "activity":
        return <Activity log={actionLog} />;
    }
  };
  return (
    <SidePanel
      id="left"
      title={title}
      open={open}
      width={width}
      least={LEAST}
      most={PANEL_LIMITS.maxWidth}
      onWidth={(w) => {
        s.resize("left", Math.max(LEAST, w), PANEL_LIMITS.minHeight);
      }}
      onEscape={escapeShelf}
      onClose={() => {
        // Closing the form of a tool leaves the tool; typed values not applied are asked about
        // first (B0.19, D-152 item 3).
        if (shelf === "site" && SITE_TOOLS[s.activeTool ?? ""] !== undefined) {
          s.stopTool();
          if (shellStore.getState().activeTool !== null) return;
        }
        foldShelf();
      }}
    >
      {opened.map((id) => (
        <div key={id} className="shelf-body" data-shelf={id} hidden={id !== shelf}>
          <PanelBoundary code={CODES[id]} message="This panel stopped working." showError>
            {content(id)}
          </PanelBoundary>
        </div>
      ))}
    </SidePanel>
  );
}
