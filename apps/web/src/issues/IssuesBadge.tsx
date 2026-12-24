/** B0.9 `web.issues`: the count of open issues in the top bar. No count when there is none, or
 * when the issues cannot be read or the self-audit is off (R25). */
import { planted } from "../panels/PanelBoundary.js";
import { openCount, useIssues } from "./store.js";

export function IssuesBadge() {
  if (planted("web.issues.badge")) throw new Error("A fault planted by a test.");
  const count = useIssues(openCount);
  if (count === null || count === 0) return null;
  return (
    <span className="issues-badge" data-issues-open={count}>
      {count}
    </span>
  );
}
