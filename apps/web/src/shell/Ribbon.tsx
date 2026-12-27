/**
 * The ribbon: the row of fourteen tabs with the panel buttons at its right (32 px), and the band
 * of tools for the open tab (64 px). Tools are icons only, two rows per group; the diagonal arrow
 * at each group's corner opens all its tools with names and phases. File opens the File menu.
 */
import { ListItem, PlainButton, Popup } from "../design/parts.js";
import { useRef } from "react";
import { Icon, IconButton } from "../design/controls.js";
import { Menu, useDismiss } from "../design/Menu.js";
import { Tabs } from "../design/Tabs.js";
import { useOnScreen } from "../design/planned.js";
import { greyed } from "../design/Tooltip.js";
import {
  control,
  controls,
  controlsOf,
  laterOf,
  RIBBON_TABS,
  type Control,
  type RibbonGroup,
} from "./commands.js";
import { useAnnotations, useSheetChoice } from "../annotations/store.js";
import { layerShown } from "./layers.js";
import { groupOff, tabsShown, toolOff } from "./switches.js";
import { panelShown, type ShellState } from "./store.js";
import { shellStore, useShell } from "./useShell.js";

/** Whether a control's state is "on": the active tool, a lit panel, the chosen style. */
export function isOn(c: Control, s: ShellState): boolean | undefined {
  if (laterOf(c) !== undefined || c.binding === undefined) return undefined;
  if (!("screen" in c.binding)) return c.prompt === undefined ? undefined : s.activeTool === c.id;
  const kind = s.activeView === null ? null : s.activeView.startsWith("3d") ? "3d" : "plan";
  switch (c.binding.screen) {
    case "tool.select":
    case "tool.measure":
    case "site.search":
      return s.activeTool === c.id;
    case "panel.browser":
    case "panel.layers":
    case "panel.properties":
    case "panel.figures":
    case "panel.ai":
      return s.isLit(c.binding.screen.slice(6) as "browser");
    case "panel.statusbar":
      return s.showStatusBar;
    case "panel.reports":
      return panelShown(s, "reports");
    case "panel.issues":
      return panelShown(s, "issues");
    case "annotations.show":
      return (s.newScreen ? useSheetChoice : useAnnotations).getState().on;
    case "tools.planned":
      return s.plannedTools;
    case "windows.one":
      return s.windows === "one";
    case "windows.two":
      return s.windows === "two";
    case "style.shaded":
    case "style.wireframe":
      return kind !== null && s.styles[kind] === c.binding.screen.slice(6);
    case "screen.open":
    case "screen.collapsed":
    case "screen.viewOnly":
      return s.screen === c.binding.screen.slice(7);
    case "panel.rules":
      return panelShown(s, "rules");
    case "rules.envelope":
      return s.newScreen ? s.envelopeOn : layerShown(s.layers, "envelope");
    case "figures.limits":
      return s.figureLimits;
    default:
      return undefined;
  }
}

const PANEL_BUTTONS = [
  "browser",
  "layers",
  "properties",
  "figures",
  "rules",
  "reports",
  "arcazar-ai",
] as const;

export function Ribbon() {
  const tab = useShell((s) => s.ribbonTab);
  const fileMenu = useShell((s) => s.fileMenu);
  const popup = useShell((s) => s.popup);
  const state = useShell((s) => s);
  // Drawn again when the annotations are switched, here or in the plan's bar.
  useAnnotations((s) => s.on);
  const current = RIBBON_TABS.find((t) => t.name === tab) ?? RIBBON_TABS[3];
  const groupRefs = useRef(new Map<string, HTMLDivElement | null>());
  const store = shellStore.getState();
  const onScreen = useOnScreen();
  return (
    <>
      <div className="tab-row" data-bar="tabs">
        <Tabs
          kind="ribbon"
          label="Ribbon"
          selected={fileMenu ? "File" : tab}
          items={tabsShown(onScreen).map((t) => ({
            id: t.name,
            label: t.name,
            ...(t.later === undefined ? {} : { later: t.later }),
          }))}
          onSelect={(id) => {
            store.setRibbonTab(id);
          }}
        />
        {fileMenu && <FileMenu />}
        <div className="panel-buttons" role="group" aria-label="Panels">
          {PANEL_BUTTONS.filter((name) => !toolOff(`view.panels.${name}`)).map((name) => {
            const c = control(`view.panels.${name}`);
            return (
              <IconButton
                key={name}
                kind="panel"
                icon={c.icon}
                label={`${c.label} panel`}
                tip={c.label}
                pressed={isOn(c, state) === true}
                control={c.id}
                onClick={() => {
                  store.use(c);
                }}
              >
                <span className="underline" data-underline aria-hidden="true" />
              </IconButton>
            );
          })}
        </div>
      </div>
      <div
        className="tool-band"
        data-bar="tools"
        role="tabpanel"
        aria-label={`${current?.name ?? ""} tools`}
      >
        {current?.groups.map((g) => {
          const key = `${current.name}/${g.name}`;
          if (groupOff(current.name, g.name)) return null;
          const tools = controlsOf(current.name, g.name).filter(
            (c) => !toolOff(c.id) && onScreen(laterOf(c)),
          );
          if (tools.length === 0) return null;
          return (
            <div
              key={key}
              ref={(el) => {
                groupRefs.current.set(key, el);
              }}
              role="group"
              aria-label={g.label}
              className="tool-group"
            >
              <div className="tool-grid">
                {tools
                  .filter((c) => c.shown)
                  .map((c) => (
                    <IconButton
                      key={c.id}
                      kind="tool"
                      icon={c.icon}
                      size="lg"
                      label={c.label}
                      control={c.id}
                      pressed={isOn(c, state)}
                      active={state.activeTool === c.id}
                      {...(laterOf(c) === undefined ? {} : { later: laterOf(c) })}
                      onClick={() => {
                        store.use(c);
                      }}
                    />
                  ))}
              </div>
              <PlainButton
                className="corner-arrow"
                aria-label={`All ${g.label} tools`}
                aria-expanded={popup === key}
                onClick={() => {
                  store.setPopup(popup === key ? null : key);
                }}
              >
                <Icon name="corner" size="xs" />
              </PlainButton>
              {popup === key && (
                <GroupPopup
                  tab={current.name}
                  group={g}
                  onClose={() => {
                    store.setPopup(null);
                  }}
                />
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

/** Every tool of one group, with names and phases. */
function GroupPopup(p: { tab: string; group: RibbonGroup; onClose: () => void }) {
  const { ref, onKeyDown } = useDismiss<HTMLDivElement>(p.onClose, "[data-control]");
  const activeTool = useShell((s) => s.activeTool);
  const onScreen = useOnScreen();
  const tools = controlsOf(p.tab, p.group.name).filter(
    (c) => !toolOff(c.id) && onScreen(laterOf(c)),
  );
  return (
    <Popup
      ref={ref}
      label={`All ${p.group.label} tools`}
      className="group-popup"
      onKeyDown={onKeyDown}
    >
      <div className="panel-head">
        <h2 className="panel-title">{p.group.label}</h2>
        <span className="popup-count">
          {tools.length} {tools.length === 1 ? "tool" : "tools"}
        </span>
        <IconButton kind="head" size="sm" icon="close" label="Close" onClick={p.onClose} />
      </div>
      <div className="popup-grid">
        {tools.map((c) => (
          <ListItem
            key={c.id}
            className={`popup-tool${activeTool === c.id ? " is-active" : ""}`}
            data-control={c.id}
            {...greyed(c.label, laterOf(c))}
            onClick={
              laterOf(c) === undefined
                ? () => {
                    p.onClose();
                    shellStore.getState().use(c);
                  }
                : undefined
            }
          >
            <Icon name={c.icon} />
            <span className="popup-name">{c.label}</span>
            <span className="popup-phase">{laterOf(c) ?? ""}</span>
          </ListItem>
        ))}
      </div>
    </Popup>
  );
}

/** The File menu: the File tools of plan 9.9 by group. */
function FileMenu() {
  const store = shellStore.getState();
  const file = controls.filter((c) => c.tab === "File");
  return (
    <Menu
      label="File"
      className="file-menu"
      onClose={() => {
        store.setFileMenu(false);
      }}
      items={file.map((c, i) => ({
        id: c.id,
        label: c.label,
        control: c.id,
        separatorBefore: i > 0 && file[i - 1]?.group !== c.group,
        ...(laterOf(c) === undefined ? {} : { later: laterOf(c) }),
        onSelect: () => {
          store.use(c);
        },
      }))}
    />
  );
}
