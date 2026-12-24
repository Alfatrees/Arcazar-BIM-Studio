/**
 * B0.9 `web.issues`: the self-audit's routes for the open project, as the badge and the panel use
 * them. Given by the project screen, also when the project itself cannot be opened (R34).
 */
import { createContext, useContext, type ReactNode } from "react";
import type { IssueCounts, IssueDetail, IssueList, ReadyList, Repair } from "../state/server.js";

export interface IssuesServer {
  list(): Promise<IssueList>;
  one(issue: string): Promise<IssueDetail>;
  repairs: () => Promise<Repair[]>;
  counts: () => Promise<IssueCounts>;
  ready: () => Promise<ReadyList>;
  audit(): Promise<void>;
  fix(issue: string): Promise<void>;
  dismiss(issue: string, reason: string): Promise<void>;
  reopen(issue: string): Promise<void>;
  /** The design as it was before the fault, as a new option, which then opens. */
  openEarlier(issue: string): Promise<void>;
  /** Carries out a repair. The design it changed is taken in before this ends. */
  keep(repair: string): Promise<void>;
  refuse(repair: string): Promise<void>;
  /** The agent run that made a change of the history, or null. */
  runOf(sequence: number): Promise<string | null>;
}

const IssuesContext = createContext<IssuesServer | null>(null);

export function IssuesProvider({ value, children }: { value: IssuesServer; children: ReactNode }) {
  return <IssuesContext.Provider value={value}>{children}</IssuesContext.Provider>;
}

export function useIssuesServer(): IssuesServer | null {
  return useContext(IssuesContext);
}
