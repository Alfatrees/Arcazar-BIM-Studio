/** B0.9 `web.issues`: the words and the counts a person reads (R13, R25). */
import { beforeEach, expect, test } from "vitest";
import type { Issue, IssueList, IssueMessage } from "../state/server.js";
import { openCount, useIssues } from "./store.js";
import { elementOf, news, newest, plain, sourceWords, title } from "./words.js";

const issue = (over: Partial<Issue>, evidence: Partial<Issue["evidence"]> = {}): Issue => ({
  id: "i1",
  number: 1,
  title: "A bye-law value is not as in the library: coverage.max",
  check: "rule.verified_unchanged",
  module: "core.rules",
  kind: "content",
  severity: "high",
  option: null,
  subject: null,
  place: "coverage.max",
  evidence: {
    name: null,
    found: "0.5",
    expected: "0.4",
    needs: null,
    since: 1,
    earlier: null,
    ...evidence,
  },
  repairable: "yes",
  state: "open",
  dismissed_because: null,
  times_reopened: 0,
  found_at: "2026-12-24T10:00:00Z",
  changed_at: "2026-12-24T10:00:00Z",
  fixed_at: null,
  ...over,
});
const message = (row: number, of: string, state = "open"): IssueMessage => ({
  row,
  issue: of,
  number: 1,
  severity: "high",
  state,
  words: "",
  at: "2026-12-24T10:00:00Z",
});
const list = (issues: Issue[], messages: IssueMessage[], on = true): IssueList => ({
  audit: { on, by_operator: false, seen: [], last: null },
  open: issues.length,
  option: null,
  issues,
  messages,
});

test("a title names the bye-law's value in words", () => {
  expect(title(issue({}))).toBe("A bye-law value is not as in the library: Ground coverage");
  // A figure and a key nobody named stay as they are.
  expect(plain("Too much: 0.5 of x.y")).toBe("Too much: 0.5 of x.y");
  const a1 = "0193d0000000700080000000000000b1";
  expect(elementOf(issue({ place: a1 }))).toBe(a1);
  expect(elementOf(issue({}))).toBeNull();
});

test("a message is given once, for what is new and open", () => {
  const two = issue({ id: "i2", number: 2, title: "The plot boundary is not closed" });
  const held = list([issue({}), two], [message(3, "i2"), message(1, "i1")]);
  expect(newest(held)).toBe(3);
  expect(news(held, list([], []))).toBe("2 new issues. Open Issues to see them.");
  expect(news(held, list([issue({})], [message(1, "i1")]))).toBe(
    "New issue 2. The plot boundary is not closed",
  );
  expect(news(held, held)).toBeNull();
  expect(news(list([two], [message(4, "i2", "fixed")]), held)).toBeNull();
  // A repair refused leaves the issue open, which is no news; one that came back is.
  expect(news(list([two], [message(5, "i2", "open")]), held)).toBeNull();
  expect(news(list([two], [message(5, "i2", "reopened")]), held)).toMatch(
    /^Issue 2 is open again\./,
  );
});

beforeEach(() => {
  useIssues.getState().clear();
});

test("the badge has no count when the issues are not read, not available or switched off", () => {
  const count = () => openCount(useIssues.getState());
  expect(count()).toBeNull();
  useIssues.getState().took(list([issue({})], []));
  expect(count()).toBe(1);
  useIssues.getState().failed("The store does not answer.");
  expect(count()).toBeNull();
  useIssues.getState().took(list([issue({})], [], false));
  expect(count()).toBeNull();
});

test("the issues of one run are left when another issue is chosen or the project is left", () => {
  useIssues.getState().ofRun("r1");
  expect(useIssues.getState()).toMatchObject({ run: "r1", view: "issues", chosen: null });
  useIssues.getState().clear();
  expect(useIssues.getState().run).toBeNull();
});

test("where an entry of the ready list comes from", () => {
  expect(sourceWords({ module: "core.rules", where: "3.2.4" })).toBe("Rules, 3.2.4");
  expect(sourceWords({ module: "server.reports", where: "Reports" })).toBe("Reports");
});
