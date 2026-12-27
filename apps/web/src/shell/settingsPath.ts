/** B0.29 R1: each part of the settings has an address of its own, and each setting an anchor in it,
 * so that the chat, a message and the search can lead to it. */
export const SETTINGS = "/settings";
export const FIRST_PART = "appearance";

export const isSettings = (path: string) => path === SETTINGS || path.startsWith(`${SETTINGS}/`);

/** The part a path names; the first one when it names none. */
export const partOfPath = (path: string) => path.slice(SETTINGS.length + 1) || FIRST_PART;

export const settingsPath = (part: string, setting?: string) =>
  `${SETTINGS}/${part}${setting === undefined ? "" : `#${setting}`}`;

/** Opens a part from anywhere; the application follows the browser's address. */
export function openSettings(part: string, setting?: string): void {
  history.pushState(null, "", settingsPath(part, setting));
  dispatchEvent(new PopStateEvent("popstate"));
}
