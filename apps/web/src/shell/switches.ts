/**
 * B0.12 (D-102 item 10): per-session switches for the new screen modules, until B0.6 brings the
 * operator's switches (backlog 49). The session setting `arcazar.off` lists the modules switched
 * off, separated by commas. A module switched off shows none of its tools or panels; the rest of
 * the screen goes on.
 */

/** The ribbon groups each switchable module owns, as `tab/group`. */
const GROUPS: Record<string, string[]> = {
  "web.programme": ["Concept/Program"],
};

/** The ribbon tools each switchable module owns, by control id, where its group is shared. */
const TOOLS: Record<string, string[]> = {
  "web.planning": [
    "architecture.build.rooms-and-areas",
    "architecture.datum.grid",
    "concept.promote-to.room",
  ],
};

/** True when `module`, such as `web.programme`, is switched off for this session. */
export function isOff(module: string): boolean {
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
