/**
 * The top bar, 40 px: the brand, the project and its save state, command search, undo and redo,
 * Issues, Arcazar AI, Share, theme, help and account (plan 9.1, 9.9).
 */
import { PlainButton } from "../design/parts.js";
import { Brand, Icon, IconButton } from "../design/controls.js";
import { Menu } from "../design/Menu.js";
import { useOnScreen } from "../design/planned.js";
import { greyed } from "../design/Tooltip.js";
import { IssuesBadge } from "../issues/IssuesBadge.js";
import { PanelBoundary } from "../panels/PanelBoundary.js";
import { control } from "./commands.js";
import type { LinkView } from "./store.js";
import { shellStore, useShell } from "./useShell.js";

const c = (name: string) => control(`top-bar.top-bar.${name}`);
const use = (name: string) => () => {
  shellStore.getState().use(c(name));
};
/** The save state in a few words: saved, being sent, kept here while offline, or waiting for a
 * retry of a save the server did not take (B0.13 R25). */
function saveWords(link: LinkView): string {
  if (link.unsent === 0) return "Saved";
  if (link.connection === "signedOut") return "Sign in again to save";
  const unsent = String(link.unsent);
  if (link.retrying === true) {
    return link.connection === "offline"
      ? `Offline: ${unsent} unsent, retrying soon`
      : `Not saved yet: ${unsent} unsent, retrying soon`;
  }
  if (link.connection === "online") return "Saving…";
  return `Offline: ${unsent} unsent`;
}

const THEME_NAMES = { dark: "Dark", light: "Light", wireframe: "Wireframe" } as const;

export function TopBar({ onSettings }: { onSettings: () => void }) {
  const theme = useShell((s) => s.theme);
  const menu = useShell((s) => s.menu);
  const project = useShell((s) => s.project);
  const projects = useShell((s) => s.projects);
  const link = useShell((s) => s.link);
  const close = () => {
    shellStore.getState().setMenu(null);
  };
  const s = shellStore.getState();
  const onScreen = useOnScreen();
  const later = (name: string) => c(name).phase;
  return (
    <header className="top-bar" data-bar="top">
      <Brand />
      <span className="bar-divider" aria-hidden="true" />
      <span className="anchor">
        <PlainButton
          className="project-switch"
          aria-label="Switch project"
          aria-expanded={menu === "projects"}
          data-control={c("project-switcher").id}
          onClick={use("project-switcher")}
        >
          {project?.name ?? "No project open"}
          <Icon name="chevronDown" size="sm" />
        </PlainButton>
        {menu === "projects" && (
          <Menu
            label="Projects"
            onClose={close}
            items={[
              ...projects
                .filter((p) => p.id !== project?.id)
                .map((p) => ({
                  id: p.id,
                  label: p.name,
                  onSelect: () => {
                    shellStore.getState().editor?.switchTo(p.id);
                  },
                })),
              {
                id: "all",
                label: "All projects",
                hint: "New project",
                onSelect: () => {
                  shellStore.getState().editor?.allProjects();
                },
              },
            ]}
          />
        )}
      </span>
      <PlainButton
        className="save-state"
        data-control={c("save-state").id}
        data-connection={link.connection}
        data-unsent={link.unsent}
        onClick={use("save-state")}
      >
        {saveWords(link)}
      </PlainButton>
      <div className="top-center">
        {onScreen(later("command-search")) && (
          <span
            className="command-search is-later"
            role="button"
            tabIndex={0}
            aria-label="Search commands"
            data-control={c("command-search").id}
            {...greyed("Command search", later("command-search"))}
          >
            <Icon name="search" size="sm" />
            <span className="command-search-text">Search commands and views</span>
            <span>Ctrl K</span>
          </span>
        )}
      </div>
      <IconButton icon="undo" label="Undo" control={c("undo").id} onClick={use("undo")} />
      <IconButton icon="redo" label="Redo" control={c("redo").id} onClick={use("redo")} />
      <span className="bar-divider" aria-hidden="true" />
      <PlainButton className="bar-text" data-control={c("issues").id} onClick={use("issues")}>
        <Icon name="issues" size="sm" />
        Issues{" "}
        <PanelBoundary code="web.issues.badge_failed" quiet>
          <IssuesBadge />
        </PanelBoundary>
      </PlainButton>
      <IconButton
        icon="ai"
        label="Arcazar AI"
        control={c("arcazar-ai").id}
        onClick={use("arcazar-ai")}
      />
      {onScreen(later("share")) && (
        <PlainButton
          className="bar-text"
          data-control={c("share").id}
          {...greyed("Share", later("share"))}
        >
          Share
        </PlainButton>
      )}
      <span className="anchor">
        <PlainButton
          className="bar-text"
          aria-label={`Theme: ${THEME_NAMES[theme]}`}
          aria-expanded={menu === "theme"}
          data-control={c("theme").id}
          onClick={use("theme")}
        >
          <Icon name="theme" size="sm" />
          {THEME_NAMES[theme]}
        </PlainButton>
        {menu === "theme" && (
          <Menu
            label="Theme"
            className="menu-right"
            onClose={close}
            items={(["dark", "light", "wireframe"] as const).map((t) => ({
              id: t,
              label: THEME_NAMES[t],
              checked: theme === t,
              onSelect: () => {
                s.setTheme(t);
              },
            }))}
          />
        )}
      </span>
      <span className="anchor">
        <IconButton icon="help" label="Help" control={c("help").id} onClick={use("help")} />
        {menu === "help" && (
          <Menu
            label="Help"
            className="menu-right"
            onClose={close}
            items={[
              {
                id: "command-line",
                label: "Command line",
                hint: "F2",
                onSelect: () => {
                  s.pressPanelButton("commandLine");
                },
              },
              {
                id: "collapse",
                label: "Collapse the panels",
                hint: "F4",
                onSelect: () => {
                  s.toggleCollapsed();
                },
              },
              {
                id: "view-only",
                label: "View only",
                hint: "Esc to leave",
                onSelect: () => {
                  s.setScreen("viewOnly");
                },
              },
              {
                id: "help-centre",
                label: "Help and what is new",
                later: control("settings.application.help-and-what-is-new").phase,
              },
            ]}
          />
        )}
      </span>
      <span className="anchor">
        <IconButton
          icon="team"
          label="Account and settings"
          control={c("account").id}
          onClick={use("account")}
        />
        {menu === "account" && (
          <Menu
            label="Account"
            className="menu-right"
            onClose={close}
            items={[{ id: "settings", label: "Settings", onSelect: onSettings }]}
          />
        )}
      </span>
    </header>
  );
}
