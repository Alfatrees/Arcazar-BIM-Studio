/**
 * The top bar, 40 px: the brand, the project and its save state, command search, undo and redo,
 * Issues, Arcazar AI, Share, theme, help and account (plan 9.1, 9.9).
 */
import { Brand, Icon, IconButton } from "../design/controls.js";
import { Menu } from "../design/Menu.js";
import { greyed } from "../design/Tooltip.js";
import { control } from "./commands.js";
import { shellStore, useShell } from "./useShell.js";

const c = (name: string) => control(`top-bar.top-bar.${name}`);
const use = (name: string) => () => {
  shellStore.getState().use(c(name));
};
const THEME_NAMES = { dark: "Dark", light: "Light", wireframe: "Wireframe" } as const;

export function TopBar({ onSettings }: { onSettings: () => void }) {
  const theme = useShell((s) => s.theme);
  const menu = useShell((s) => s.menu);
  const close = () => {
    shellStore.getState().setMenu(null);
  };
  const s = shellStore.getState();
  const later = (name: string) => c(name).phase;
  return (
    <header className="top-bar" data-bar="top">
      <Brand />
      <span className="bar-divider" aria-hidden="true" />
      <span className="anchor">
        <button
          type="button"
          className="project-switch"
          aria-label="Switch project"
          aria-expanded={menu === "projects"}
          data-control={c("project-switcher").id}
          onClick={use("project-switcher")}
        >
          No project open
          <Icon name="chevronDown" size="sm" />
        </button>
        {menu === "projects" && (
          <Menu
            label="Projects"
            onClose={close}
            items={[
              {
                id: "open",
                label: "Open project",
                onSelect: () => {
                  s.use(control("file.project.open-project"));
                },
              },
              {
                id: "new",
                label: "New project",
                onSelect: () => {
                  s.use(control("file.project.new-project"));
                },
              },
            ]}
          />
        )}
      </span>
      <button
        type="button"
        className="save-state"
        data-control={c("save-state").id}
        onClick={use("save-state")}
      >
        Saved
      </button>
      <div className="top-center">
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
      </div>
      <IconButton icon="undo" label="Undo" control={c("undo").id} onClick={use("undo")} />
      <IconButton icon="redo" label="Redo" control={c("redo").id} onClick={use("redo")} />
      <span className="bar-divider" aria-hidden="true" />
      <button
        type="button"
        className="bar-text"
        aria-label="Issues"
        data-control={c("issues").id}
        {...greyed("Issues", later("issues"))}
      >
        <Icon name="issues" size="sm" />
        Issues
      </button>
      <IconButton
        icon="ai"
        label="Arcazar AI"
        later={later("arcazar-ai")}
        control={c("arcazar-ai").id}
      />
      <button
        type="button"
        className="bar-text"
        data-control={c("share").id}
        {...greyed("Share", later("share"))}
      >
        Share
      </button>
      <span className="anchor">
        <button
          type="button"
          className="bar-text"
          aria-label={`Theme: ${THEME_NAMES[theme]}`}
          aria-expanded={menu === "theme"}
          data-control={c("theme").id}
          onClick={use("theme")}
        >
          <Icon name="theme" size="sm" />
          {THEME_NAMES[theme]}
        </button>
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
