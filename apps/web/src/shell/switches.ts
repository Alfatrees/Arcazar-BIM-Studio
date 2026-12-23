/**
 * B0.12 (D-102 item 10): per-session switches for the screen modules. The session setting
 * `arcazar.off` lists the modules switched off, separated by commas. B0.6 module J adds the
 * operator's switches (backlog 49, R29): the server's `GET /switches`, read each time a project
 * opens, names the modules off for this account or for everyone. A module switched off by
 * either shows none of its tools or panels; the rest of the screen goes on.
 */

import { controls, laterOf, RIBBON_TABS } from "./commands.js";

/** The modules the operator switched off, from the server's `GET /switches`. */
let serverOff: readonly string[] = [];

/** Sets the operator's switches, as the server gave them when the project opened. */
export function setServerOff(modules: readonly string[]): void {
  serverOff = [...modules];
}

/** The ribbon groups each switchable module owns, as `tab/group`. */
const GROUPS: Record<string, string[]> = {
  "web.programme": ["Concept/Program"],
  "web.rules": ["Site/Rules"],
};

/** The ribbon tools each switchable module owns, by control id, where its group is shared. */
const TOOLS: Record<string, string[]> = {
  "web.rules": ["view.panels.rules"],
  "web.planning": [
    "architecture.build.rooms-and-areas",
    "architecture.datum.grid",
    "concept.promote-to.room",
  ],
};

/** True when `module`, such as `web.programme`, is switched off for this session. */
export function isOff(module: string): boolean {
  if (serverOff.includes(module)) return true;
  try {
    return (sessionStorage.getItem("arcazar.off") ?? "").split(",").includes(module);
  } catch {
    return false;
  }
}

/** True when the ribbon group `tab/group` belongs to a module switched off. */
export function groupOff(tab: string, group: string): boolean {
  const key = `${tab}/${group}`;
  return Object.entries(GROUPS).some(([module, groups]) => groups.includes(key) && isOff(module));
}

/** True when the ribbon tool `id` belongs to a module switched off. */
export function toolOff(id: string): boolean {
  return Object.entries(TOOLS).some(([module, ids]) => ids.includes(id) && isOff(module));
}

/** The ribbon tabs on the screen: one whose every tool is hidden or switched off is not shown. */
export function tabsShown(onScreen: (later: string | undefined) => boolean) {
  return RIBBON_TABS.filter(
    (t) =>
      onScreen(t.later) &&
      controls.some(
        (c) =>
          c.tab === t.name && !groupOff(t.name, c.group) && !toolOff(c.id) && onScreen(laterOf(c)),
      ),
  );
}
