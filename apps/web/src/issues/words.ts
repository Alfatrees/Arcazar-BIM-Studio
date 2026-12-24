/** B0.9 `web.issues`: the self-audit's codes in the words a person reads. */
import { keyLabel } from "../rules/view.js";
import type { Issue, IssueList, IssueMessage } from "../state/server.js";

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

/** The newest message of a list; 0 when there is none. */
export const newest = (list: IssueList) => Math.max(0, ...list.messages.map((m) => m.row));

/** What to say of the issues that arrived after `seen`, or null when none did (R13). */
export function news(list: IssueList, seen: number): string | null {
  const fresh = list.messages.filter(
    (m: IssueMessage) => m.row > seen && (m.state === "open" || m.state === "reopened"),
  );
  const issues = [...new Set(fresh.map((m) => m.issue))];
  const first = list.issues.find((i) => i.id === issues[0]);
  if (first === undefined) return null;
  if (issues.length > 1) return `${String(issues.length)} new issues. Open Issues to see them.`;
  return `New issue ${String(first.number)}. ${title(first)}`;
}

export const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
