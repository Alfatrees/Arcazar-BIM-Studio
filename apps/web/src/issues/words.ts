/** B0.9 `web.issues`: the self-audit's codes in the words a person reads. */
import { keyLabel } from "../rules/view.js";
import type { Issue, IssueCounts, IssueList, IssueMessage } from "../state/server.js";

export const SEVERITY: Record<Issue["severity"], string> = {
  high: "High",
  medium: "Medium",
  low: "Low",
};

export const STATE: Record<Issue["state"], string> = {
  open: "open",
  reopened: "open again",
  fixing: "a repair is being worked out",
  proposed: "a repair waits for you",
  "partly fixed": "fixed in part",
  "not fixed": "not fixed",
  fixed: "fixed",
  dismissed: "dismissed",
};

export const KIND: Record<Issue["kind"], string> = {
  project: "In your project",
  content: "In the bye-laws and other content",
  application: "In the application itself",
  outside: "Outside the application",
};

/** Where an entry of the ready list comes from. */
const MODULE: Record<string, string> = {
  "core.model": "Model",
  "core.rules": "Rules",
  "core.planning": "Programme",
  "server.register": "Properties",
  "server.reports": "Reports",
  "server.audit": "Self-audit",
};

/** "Rules, 3.2.4"; one name alone where both say the same. */
export function sourceWords(source: { module: string; where: string }): string {
  const module = MODULE[source.module] ?? source.module;
  return source.where === module ? module : `${module}, ${source.where}`;
}

/** The sentence with the keys of the bye-law's values in words: "coverage.max" reads "Ground
 * coverage". */
export const plain = (words: string) => words.replace(/\b[a-z_]+(?:\.[a-z_0-9]+)+\b/g, keyLabel);

export const title = (issue: Issue) => plain(issue.title);

/** The identity of the element an issue stands at, when it is one. */
export function elementOf(issue: Issue): string | null {
  return /^[0-9a-f]{32}$/.test(issue.place) ? issue.place : null;
}

/** How long a repair took, as a person says it. */
export function lasted(seconds: number): string {
  const [n, unit] =
    seconds < 90
      ? [seconds, "second"]
      : seconds < 5400
        ? [seconds / 60, "minute"]
        : seconds < 129_600
          ? [seconds / 3600, "hour"]
          : [seconds / 86_400, "day"];
  return `${String(Math.round(n))} ${unit}${Math.round(n) === 1 ? "" : "s"}`;
}

/** The counts of R16 in one line. */
export function countWords(c: IssueCounts): string {
  const time =
    c.seconds_to_fix === null ? "" : ` Time to fix, on average: ${lasted(c.seconds_to_fix)}.`;
  return `Found ${String(c.found)}, fixed ${String(c.fixed)}, ${String(c.fixed_first_time)} at the first try. Opened again: ${String(c.reopened)}.${time}`;
}

/** The newest message of a list; 0 when there is none. */
export const newest = (list: IssueList) => Math.max(0, ...list.messages.map((m) => m.row));

/** What to say of the issues that arrived since the list `before`, or null when none did (R13).
 * One that is open again because its repair was refused is no news. */
export function news(list: IssueList, before: IssueList): string | null {
  const known = new Set(before.issues.map((i) => i.id));
  const seen = newest(before);
  const fresh = list.messages.filter(
    (m: IssueMessage) =>
      m.row > seen && (m.state === "reopened" || (m.state === "open" && !known.has(m.issue))),
  );
  const issues = [...new Set(fresh.map((m) => m.issue))];
  const first = list.issues.find((i) => i.id === issues[0]);
  if (first === undefined) return null;
  if (issues.length > 1)
    return `${String(issues.length)} ${issues.some((i) => known.has(i)) ? "open" : "new"} issues. Open Issues to see them.`;
  const back = known.has(first.id);
  return `${back ? "Issue" : "New issue"} ${String(first.number)}${back ? " is open again" : ""}. ${title(first)}`;
}

export const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
