/**
 * The status bar, 28 px: messages and prompts, the level, snap and units, the command line's
 * button, the open views as tabs, and the one, two or four window switch. The units are the open
 * project's, in plain names, areas following the system (B0.18 R16, R21, R46).
 */
import { Button, IconButton } from "../design/controls.js";
import { Menu } from "../design/Menu.js";
import { StatusDivider, StatusMessage, StatusReading, ViewTabs } from "../design/StatusBar.js";
import { areaName, lengthName } from "../plot-entry/unitSystem.js";
import { useUnits } from "../state/units.js";
import { control } from "./commands.js";
import { VIEWS, type ViewId } from "./store.js";
import { isOff } from "./switches.js";
import { shellStore, useShell } from "./useShell.js";
import { usePlanLevel } from "./WindowHost.js";

export function ShellStatusBar() {
  const status = useShell((s) => s.status);
  const unfinished = useShell((s) => Object.keys(s.works).length > 0);
  const queued = useShell((s) => s.queue.length > 0);
  const snap = useShell((s) => s.snap);
  const units = useUnits();
  const level = usePlanLevel();
  const views = useShell((s) => s.views);
  const active = useShell((s) => s.activeView);
  const windows = useShell((s) => s.windows);
  const menu = useShell((s) => s.menu);
  const commandLine = useShell((s) => s.panels.commandLine.open && s.screen === "open");
  const s = shellStore.getState();
  const four = control("view.windows.four");
  return (
    <footer className="status-bar" data-bar="status">
      <StatusMessage>{status}</StatusMessage>
      {/* Unfinished work (B0.19, D-152): discard it by pointer, as with Escape, or clear the
          tools waiting their turn. Shown only when there is something to act on. */}
      {unfinished && (
        <Button
          tone="quiet"
          label="Discard the unfinished work"
          onClick={() => {
            s.discard();
          }}
        >
          Discard
        </Button>
      )}
      {queued && (
        <Button
          tone="quiet"
          label="Clear the queue"
          onClick={() => {
            s.clearQueue();
          }}
        >
          Clear the queue
        </Button>
      )}
      <StatusReading>Level: {level}</StatusReading>
      <StatusReading>Snap: {snap ? "on" : "off"}</StatusReading>
      {units !== null && (
        <StatusReading>
          {lengthName(units.length)} · {areaName(units.system)}
        </StatusReading>
      )}
      <IconButton
        icon="terminal"
        size="sm"
        kind="panel"
        label="Command line panel"
        tip="Command line (F2)"
        pressed={commandLine}
        onClick={() => {
          s.runScreenAction("panel.commandLine");
        }}
      >
        <span className="underline" data-underline aria-hidden="true" />
      </IconButton>
      <StatusDivider />
      <ViewTabs
        views={views.map((v) => ({ id: v, label: VIEWS[v].label }))}
        active={active}
        onChoose={(id) => {
          s.chooseView(id as ViewId);
        }}
        onClose={(id) => {
          s.closeView(id as ViewId);
        }}
      >
        <span className="anchor">
          <IconButton
            icon="plus"
            size="sm"
            label="Open a view"
            onClick={() => {
              s.setMenu("views");
            }}
          />
          {menu === "views" && (
            <Menu
              label="Open a view"
              className="menu-up menu-right"
              onClose={() => {
                s.setMenu(null);
              }}
              items={(Object.keys(VIEWS) as ViewId[])
                // Elevations and sections stand on the new screen.
                .filter((v) => v !== "elevation" && v !== "section")
                // The Programme is not offered while its module is switched off.
                .filter((v) => v !== "programme" || !isOff("web.programme"))
                .map((v) => ({
                  id: v,
                  label: VIEWS[v].label,
                  onSelect: () => {
                    s.openView(v);
                  },
                }))}
            />
          )}
        </span>
      </ViewTabs>
      <div className="window-switch" role="group" aria-label="Windows">
        <IconButton
          icon="oneWindow"
          size="sm"
          label="One window"
          pressed={windows === "one"}
          control="view.windows.one"
          onClick={() => {
            s.use(control("view.windows.one"));
          }}
        />
        <IconButton
          icon="twoWindows"
          size="sm"
          label="Two windows side by side"
          pressed={windows === "two"}
          control="view.windows.two-side-by-side"
          onClick={() => {
            s.use(control("view.windows.two-side-by-side"));
          }}
        />
        <IconButton
          icon="fourWindows"
          size="sm"
          label="Four windows"
          later={four.phase}
          control={four.id}
        />
      </div>
    </footer>
  );
}
