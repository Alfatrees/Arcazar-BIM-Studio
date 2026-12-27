/**
 * The named screen actions (D-045): what a control does when it changes only the screen, such
 * as opening a panel, a menu or a view, or choosing a theme. None is an agent's tool yet: that is
 * B1.14 (plan 12.3).
 * The shell's store carries them out (`ShellState.runScreenAction`).
 */
export const SCREEN_ACTIONS = [
  "project.switch",
  "project.saveState",
  "project.new",
  "project.open",
  "project.recent",
  "project.settings",
  "project.close",
  "theme.menu",
  "help.open",
  "account.menu",
  "tool.select",
  "tool.measure",
  "site.search",
  "windows.one",
  "windows.two",
  "windows.four",
  "view.plan",
  "view.3d",
  // B0.28: the elevation and the section last open, on the new screen.
  "view.elevations",
  "view.sections",
  "style.shaded",
  "style.wireframe",
  "panel.browser",
  "panel.layers",
  "panel.properties",
  "panel.figures",
  "panel.ai",
  // B0.7 module D: the box of Arcazar AI, and the same with the chosen element named in it.
  "ai.ask",
  "ai.change",
  "ai.connect",
  "panel.statusbar",
  "tools.planned",
  "panel.commandLine",
  "screen.open",
  "screen.collapsed",
  "screen.viewOnly",
  "browser.search",
  "layers.show",
  // B0.12 module E: the Program tools, each opening the Programme panel at its tab.
  "programme.schedule",
  "programme.rooms",
  "programme.targets",
  "programme.matrix",
  // B0.6 module J: the Rules panel, the envelope layer and the limits on the figures card.
  "panel.rules",
  "rules.edges",
  "rules.envelope",
  "rules.byeLaws",
  "figures.limits",
  // B0.8 module E: the Reports panel.
  "panel.reports",
  // B0.9: the Issues panel; the same, opened at the issues of one agent run.
  "panel.issues",
  "issues.ofRun",
  "annotations.show",
  "settings.appearance",
  "settings.annotations",
  "settings.units",
  "settings.model",
  "settings.limits",
  "settings.account",
  "settings.notifications",
] as const;

/** The name of a screen action. */
export type ScreenAction = (typeof SCREEN_ACTIONS)[number];

export const screenActionIds: readonly string[] = SCREEN_ACTIONS;
