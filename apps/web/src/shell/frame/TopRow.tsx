/**
 * The top row of the new screen (B0.24 R16, R32): the project with its files, the save state, the
 * disciplines as tabs, undo and redo, the one drop-down of views, issues, Arcazar AI, and one
 * button for settings, theme, help and account.
 */
import { useEffect, useState } from "react";

import { Icon, IconButton } from "../../design/controls.js";
import type { IconName } from "../../design/icons.js";
import { theShell } from "../../auth/shell.js";
import type { MenuItem } from "../../design/Menu.js";
import { openNewWindow } from "../installed.js";
import { PlainButton } from "../../design/parts.js";
import { Tabs } from "../../design/Tabs.js";
import { tooltip } from "../../design/Tooltip.js";
import { IssuesBadge } from "../../issues/IssuesBadge.js";
import { PanelBoundary } from "../../panels/PanelBoundary.js";
import { control, controls, laterOnNew } from "../commands.js";
import { fitTabs } from "../fit.js";
import { THEME_NAMES, themesOf } from "../store.js";
import { tabsShown } from "../switches.js";
import { saveWords } from "../TopBar.js";
import { useModelTools, useSnapshot } from "../../state/modelContext.js";
import { shellStore, useShell } from "../useShell.js";
import { usePlanning } from "../../planning/store.js";
import { useViews } from "../../views/store.js";
import { Drop } from "./Drop.js";
import type { FrameSizes } from "./measure.js";
import { chosenView, viewItems, viewName, type Choice } from "./views.js";

const c = (name: string) => control(`top-bar.top-bar.${name}`);
const use = (name: string) => () => {
  shellStore.getState().use(c(name));
};

/** Whether there is a step to undo or to redo, as the core has them (B0.26 F48). */
function useSteps() {
  const tools = useModelTools();
  const revision = useSnapshot()?.revision;
  const [steps, setSteps] = useState({ undo: true, redo: true });
  useEffect(() => {
    if (tools === null || revision === undefined) return;
    let live = true;
    tools.query<{ undo: number | null; redo: number | null }>("steps", {}).then(
      (s) => {
        if (live) setSteps({ undo: s.undo !== null, redo: s.redo !== null });
      },
      // Not known: both stay usable, and the core says when there is nothing.
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [tools, revision]);
  return steps;
}

/** File and Home are no tabs here: their tools stand in the project's list and in Edit. */
export const disciplines = () => {
  const all = tabsShown(() => true).filter((t) => t.name !== "File" && t.name !== "Home");
  // The services stand after Structure (D-196 item 3); the present screen has them last.
  const services = all.filter((t) => SERVICES.includes(t.name));
  const others = all.filter((t) => !SERVICES.includes(t.name));
  const after = others.findIndex((t) => t.name === "Structure") + 1;
  return [...others.slice(0, after), ...services, ...others.slice(after)];
};
const SERVICES = ["Mechanical", "Electrical", "Plumbing and Fire"];

function projectItems(): MenuItem[] {
  const s = shellStore.getState();
  const file = controls.filter((x) => x.tab === "File");
  return [
    ...s.projects
      .filter((p) => p.id !== s.project?.id)
      .map((p, i) => ({
        id: p.id,
        label: p.name,
        ...(i === 0 ? { heading: "Go to another project" } : {}),
        onSelect: () => {
          s.editor?.switchTo(p.id);
        },
      })),
    {
      id: "all",
      label: "All projects",
      hint: "New project",
      onSelect: () => {
        s.editor?.allProjects();
      },
    },
    ...file.map((x, i) => {
      const later = laterOnNew(x);
      const first = file[i - 1]?.group !== x.group;
      return {
        id: x.id,
        label: x.label,
        control: x.id,
        ...(first
          ? { separatorBefore: true, heading: x.group.charAt(0).toUpperCase() + x.group.slice(1) }
          : {}),
        ...(later === undefined ? {} : { later }),
        onSelect: () => {
          s.use(x);
        },
      };
    }),
  ];
}

function settingsItems(onSettings: () => void): MenuItem[] {
  const s = shellStore.getState();
  const later = (name: string, label: string): MenuItem => {
    const phase = laterOnNew(c(name));
    return {
      id: name,
      label,
      control: c(name).id,
      ...(phase === undefined ? {} : { later: phase }),
    };
  };
  const help = laterOnNew(control("settings.application.help-and-what-is-new"));
  return [
    { id: "settings", label: "Settings", onSelect: onSettings },
    ...(theShell() === null
      ? []
      : [
          {
            id: "new-window",
            label: "New window",
            hint: "Ctrl+Shift+N",
            onSelect: openNewWindow,
          },
        ]),
    ...themesOf(s.newScreen).map((t, i) => ({
      id: t,
      label: THEME_NAMES[t],
      checked: s.theme === t,
      ...(i === 0 ? { separatorBefore: true, heading: "Theme" } : {}),
      onSelect: () => {
        s.setTheme(t);
      },
    })),
    {
      id: "activity",
      label: "Activity",
      hint: "F2",
      separatorBefore: true,
      heading: "Help",
      onSelect: () => {
        s.pressPanelButton("commandLine");
      },
    },
    {
      id: "fold",
      label: s.screen === "collapsed" ? "Show the row of tools" : "Fold the row of tools",
      hint: "F4",
      onSelect: () => {
        s.toggleCollapsed();
      },
    },
    {
      id: "view-only",
      label: "Only the drawing",
      hint: "Esc to leave",
      onSelect: () => {
        s.setScreen("viewOnly");
      },
    },
    { id: "help-centre", label: "Help and what is new", ...(help ? { later: help } : {}) },
    { ...later("command-search", "Command search"), separatorBefore: true },
    later("share", "Share"),
  ];
}

const SAVE_SIGN = { saved: "check", busy: "busy", stopped: "warn" } as const;

/** In the top row; on a phone, where that has no room for it, in the foot. */
export function SaveState() {
  const link = useShell((s) => s.link);
  const words = saveWords(link);
  const state =
    link.unsent === 0
      ? "saved"
      : link.connection === "online" && !link.retrying
        ? "busy"
        : "stopped";
  return (
    <PlainButton
      className={`save-sign is-${state}`}
      aria-label={words}
      data-control={c("save-state").id}
      data-connection={link.connection}
      data-unsent={link.unsent}
      {...tooltip(words)}
      onClick={use("save-state")}
    >
      <Icon name={SAVE_SIGN[state]} />
    </PlainButton>
  );
}

/** The signs of the views, for a phone, where the word has no room. */
const VIEW_SIGNS: Record<Choice, IconName> = {
  plan: "planView",
  "3d": "view3d",
  both: "twoWindows",
  programme: "programme",
  "plan-programme": "twoWindows",
  elevation: "elevation",
  section: "section",
  four: "fourWindows",
  none: "eyeOff",
};

function ViewsDrop({ phone }: { phone: boolean }) {
  const windows = useShell((s) => s.windows);
  const views = useShell((s) => s.views);
  const activeView = useShell((s) => s.activeView);
  const choice = chosenView({ windows, views, activeView });
  const drawn = useShell((s) => s.drawn);
  // The names are the project's, and the list ticks the plan of the level chosen.
  useViews((s) => s.list);
  usePlanning((s) => s.choice.level);
  const name = viewName(choice, { drawn });
  return (
    <Drop
      label="Views"
      items={viewItems(shellStore.getState())}
      button={(open, onClick) => (
        <PlainButton
          className="views-button"
          aria-label={`View: ${name}`}
          aria-expanded={open}
          onClick={onClick}
        >
          {phone ? <Icon name={VIEW_SIGNS[choice]} /> : name}
          <Icon name="chevronDown" size="sm" />
        </PlainButton>
      )}
    />
  );
}

export function TopRow({ sizes, onSettings }: { sizes: FrameSizes; onSettings: () => void }) {
  const tab = useShell((s) => s.ribbonTab);
  const menu = useShell((s) => s.menu);
  const project = useShell((s) => s.project);
  // Read again when what the lists show has changed.
  useShell((s) => s.projects);
  useShell((s) => s.theme);
  useShell((s) => s.screen);
  const s = shellStore.getState();
  const all = disciplines();
  const { token, tab: wide } = sizes;
  const target = token("--control-height");
  const gap = token("--space-5");
  const name = project?.name ?? "No project open";
  const shownName = sizes.phone ? 0 : Math.min(wide(name), token("--project-most")) + gap;
  // The project, the save sign, the four signs at the right, the views and the edges.
  const ends = target * 6 + shownName + wide("Plan and Programme") + gap * 9;
  const room = sizes.width - ends;
  const steps = useSteps();
  const width = (id: string) => Math.max(target, wide(id) + gap * 2);
  const row = sizes.phone
    ? []
    : fitTabs(
        all.map((t) => ({ id: t.name, width: width(t.name) })),
        tab,
        room,
        width("More") + gap * 2,
      );
  const rest = all.filter((t) => !row.includes(t.name));
  return (
    <header className="top-row" data-bar="top">
      <Drop
        label="Projects"
        items={projectItems()}
        open={menu === "projects"}
        onOpen={(open) => {
          s.setMenu(open ? "projects" : null);
        }}
        button={(open, onClick) => (
          <PlainButton
            className="project-button"
            aria-label={`Project and file: ${name}`}
            aria-expanded={open}
            data-control={c("project-switcher").id}
            onClick={onClick}
          >
            <Icon name="brand" size="lg" />
            {!sizes.phone && <span className="project-name">{name}</span>}
            <Icon name="chevronDown" size="sm" />
          </PlainButton>
        )}
      />
      {!sizes.phone && <SaveState />}
      {row.length > 0 && (
        <Tabs
          kind="ribbon"
          label="Disciplines"
          selected={tab}
          items={all
            .filter((t) => row.includes(t.name))
            .map((t) => ({
              id: t.name,
              label: t.name,
              ...(t.later === undefined ? {} : { later: t.later }),
            }))}
          onSelect={(id) => {
            s.setRibbonTab(id);
          }}
        />
      )}
      {rest.length > 0 && (
        <Drop
          label="Disciplines"
          items={rest.map((t) => ({
            id: t.name,
            label: t.name,
            hint: t.later ?? "",
            ...(sizes.phone ? { checked: t.name === tab } : {}),
            onSelect: () => {
              s.setRibbonTab(t.name);
            },
          }))}
          button={(open, onClick) => (
            <PlainButton
              className="views-button"
              aria-label={sizes.phone ? `Discipline: ${tab}` : "More disciplines"}
              aria-expanded={open}
              onClick={onClick}
            >
              {sizes.phone ? tab : "More"}
              <Icon name="chevronDown" size="sm" />
            </PlainButton>
          )}
        />
      )}
      <div className="top-ends">
        <IconButton
          icon="undo"
          label="Undo"
          control={c("undo").id}
          ready={steps.undo}
          onClick={use("undo")}
        />
        <IconButton
          icon="redo"
          label="Redo"
          control={c("redo").id}
          ready={steps.redo}
          onClick={use("redo")}
        />
        <ViewsDrop phone={sizes.phone} />
        {!sizes.phone && (
          <>
            <span className="issues-sign">
              <IconButton
                icon="issues"
                label="Issues"
                control={c("issues").id}
                onClick={use("issues")}
              />
              <PanelBoundary code="web.issues.badge_failed" quiet>
                <IssuesBadge />
              </PanelBoundary>
            </span>
            <IconButton
              icon="ai"
              label="Arcazar AI"
              control={c("arcazar-ai").id}
              onClick={use("arcazar-ai")}
            />
          </>
        )}
        <Drop
          label="Settings, theme, help and account"
          items={settingsItems(onSettings)}
          button={(open, onClick) => (
            <span data-open={open}>
              <IconButton
                icon="settings"
                label="Settings, theme, help and account"
                control={c("account").id}
                onClick={onClick}
              />
            </span>
          )}
        />
      </div>
    </header>
  );
}
