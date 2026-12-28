/**
 * The workspace (D-040): top bar, ribbon, windows, docked panels and status bar, in three
 * screen states: open, collapsed (F4) and view only (Esc leaves it). F2 opens the command line.
 * With the new screen on (B0.24) another frame stands around the same windows and panels.
 */
import { useEffect, useLayoutEffect, type CSSProperties, type ReactNode } from "react";
import { Chat } from "../agents/Chat.js";
import { SheetData } from "../annotations/SheetData.js";
import { Button } from "../design/controls.js";
import { TooltipLayer } from "../design/Tooltip.js";
import type { ActionLog } from "../panels/CommandLine.js";
import { PanelBoundary } from "../panels/PanelBoundary.js";
import { Parameters } from "../panels/parameters/Parameters.js";
import { PlanningData } from "../planning/PlanningData.js";
import { control } from "./commands.js";
import { Docks } from "./Docks.js";
import { Cue } from "./frame/Cue.js";
import { Foot } from "./frame/Foot.js";
import { useFrameSizes } from "./frame/measure.js";
import { Rail } from "./frame/Rail.js";
import { Shelf } from "./frame/Shelf.js";
import { ToolsRow } from "./frame/ToolsRow.js";
import { TopRow } from "./frame/TopRow.js";
import { HISTORY, historyKey, typing } from "./keys.js";
import { Ribbon } from "./Ribbon.js";
import { ShellStatusBar } from "./ShellStatusBar.js";
import { TopBar } from "./TopBar.js";
import { BOTH_SIDES_FROM, docksShown, parametersShown, shelfShown } from "./store.js";
import { isOff } from "./switches.js";
import { shellStore, useShell } from "./useShell.js";
import { ViewsData } from "../views/ViewsData.js";
import { WindowHost, type WindowSlots } from "./WindowHost.js";

interface WorkspaceProps {
  slots: WindowSlots;
  actionLog: ActionLog;
  onSettings: () => void;
  /** Panels of other modules in the left column while the screen is open, such as the Site
   * panel, under the browser's (B0.23 R13). */
  panels?: ReactNode;
}

export function Workspace({ slots, actionLog, onSettings, panels }: WorkspaceProps) {
  const screen = useShell((s) => s.screen);
  const newScreen = useShell((s) => s.newScreen);
  const sizes = useFrameSizes();
  // What stands beside the open panel of the left edge keeps clear of it.
  const shelf = useShell((s) => (docksShown(s) && shelfShown(s) ? s.panels.left.width : 0));
  const parameters = useShell((s) => (docksShown(s) && parametersShown(s) ? s.parametersWidth : 0));
  const statusBar = useShell((s) => s.showStatusBar);
  useLayoutEffect(() => {
    const measure = () => {
      shellStore.getState().setNarrow(window.innerWidth < BOTH_SIDES_FROM);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("resize", measure);
    };
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = shellStore.getState();
      const step = historyKey(e);
      // While a text is typed the keys belong to that text.
      if (step !== null && typing(e.target)) return;
      if (step !== null) s.use(control(HISTORY[step]));
      // Ctrl+A outside a text would mark every word of the screen (B0.26 F50).
      else if (e.key.toLowerCase() === "a" && (e.ctrlKey || e.metaKey) && !typing(e.target)) {
        if (!s.newScreen) return;
      } else if (e.key === "F2") s.runScreenAction("panel.commandLine");
      else if (e.key === "F4") s.toggleCollapsed();
      else if (e.key === "Escape" && s.screen === "viewOnly") s.setScreen("open");
      // Escape with unfinished work asks once, then discards it (B0.19, D-152 item 3).
      else if (e.key === "Escape" && s.discard()) e.stopPropagation();
      // On the new screen it then leaves the tool, wherever the focus is but in a box.
      else if (e.key === "Escape" && s.newScreen && s.activeTool !== null && !typing(e.target))
        s.stopTool();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  const framed = screen !== "viewOnly";
  if (newScreen) {
    return (
      <div
        className={`workspace new-frame${statusBar && framed ? "" : " no-status"}`}
        data-screen={screen}
        data-phone={sizes.phone}
        data-chosen={parameters > 0}
        data-covered={parameters > 0 || shelf > 0}
        style={
          {
            "--shelf": `${String(shelf)}px`,
            "--params": `${String(parameters)}px`,
          } as CSSProperties
        }
        data-shell-ready
      >
        {framed && <TopRow sizes={sizes} onSettings={onSettings} />}
        {screen === "open" && <ToolsRow sizes={sizes} />}
        {framed && !sizes.phone && <Rail />}
        <WindowHost slots={slots} />
        {!isOff("web.planning") && <PlanningData />}
        <SheetData />
        <PanelBoundary code="web.views.failed" quiet>
          <ViewsData />
        </PanelBoundary>
        {framed && <Shelf actionLog={actionLog} site={panels} />}
        {framed && <Parameters />}
        {framed && <Docks actionLog={actionLog} />}
        {framed && (
          <div className="foot-stack">
            <Cue />
            <PanelBoundary
              code="web.chat.panel_failed"
              message="The chat stopped working."
              showError
            >
              <Chat sizes={sizes} onSettings={onSettings} />
            </PanelBoundary>
          </div>
        )}
        {framed && statusBar && <Foot sizes={sizes} />}
        {!framed && (
          <span className="show-tools">
            <Button
              tone="chip"
              label="Show the tools"
              onClick={() => {
                shellStore.getState().setScreen("open");
              }}
            >
              Show the tools
            </Button>
          </span>
        )}
        <TooltipLayer />
      </div>
    );
  }
  return (
    <div
      className={`workspace${statusBar && framed ? "" : " no-status"}`}
      data-screen={screen}
      data-shell-ready
    >
      {framed && <TopBar onSettings={onSettings} />}
      {framed && <Ribbon />}
      <WindowHost slots={slots} />
      {screen === "open" && <Docks actionLog={actionLog}>{panels}</Docks>}
      {framed && statusBar && <ShellStatusBar />}
      <TooltipLayer />
    </div>
  );
}
