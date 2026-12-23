/**
 * The workspace (D-040): top bar, ribbon, windows, docked panels and status bar, in three
 * screen states: open, collapsed (F4) and view only (Esc leaves it). F2 opens the command line.
 */
import { useEffect, type ReactNode } from "react";
import { TooltipLayer } from "../design/Tooltip.js";
import type { ActionLog } from "../panels/CommandLine.js";
import { control } from "./commands.js";
import { Docks } from "./Docks.js";
import { HISTORY, historyKey, typing } from "./keys.js";
import { Ribbon } from "./Ribbon.js";
import { ShellStatusBar } from "./ShellStatusBar.js";
import { TopBar } from "./TopBar.js";
import { shellStore, useShell } from "./useShell.js";
import { WindowHost, type WindowSlots } from "./WindowHost.js";

interface WorkspaceProps {
  slots: WindowSlots;
  actionLog: ActionLog;
  onSettings: () => void;
  /** Panels other modules float over the left dock while the screen is open, such as the Site
   * panel: the top of the dock's column of panels (B0.18 F8). */
  panels?: ReactNode;
}

export function Workspace({ slots, actionLog, onSettings, panels }: WorkspaceProps) {
  const screen = useShell((s) => s.screen);
  const statusBar = useShell((s) => s.showStatusBar);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = shellStore.getState();
      const step = historyKey(e);
      // While a text is typed the keys belong to that text.
      if (step !== null && typing(e.target)) return;
      if (step !== null) s.use(control(HISTORY[step]));
      else if (e.key === "F2") s.runScreenAction("panel.commandLine");
      else if (e.key === "F4") s.toggleCollapsed();
      else if (e.key === "Escape" && s.screen === "viewOnly") s.setScreen("open");
      // Escape with unfinished work asks once, then discards it (B0.19, D-152 item 3).
      else if (e.key === "Escape" && s.discard()) e.stopPropagation();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  const framed = screen !== "viewOnly";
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
