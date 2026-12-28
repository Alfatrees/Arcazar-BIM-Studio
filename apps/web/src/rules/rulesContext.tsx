/**
 * B0.6 module J: the server's rule routes for the open project, as the Rules panel uses them:
 * the account's sheet library, attaching and updating a sheet, and research. Given by the
 * project screen, which also re-reads the model after a change the server made.
 */
import { createContext, useContext, type ReactNode } from "react";
import type {
  ByeLawState,
  Governing,
  GoverningChoice,
  JobRecord,
  LibrarySheet,
  OpenQuestion,
  ResearchAsk,
  ResearchReport,
} from "../state/server.js";

export interface RulesServer {
  /** The project that is open. */
  project: string;
  /** The signed-in person's name, written on a confirmation or a correction. */
  person: string;
  /** What governs the project, and what a person may choose (B0.20). */
  governing(): Promise<Governing>;
  /** Records the person's choice, then re-reads the model. */
  govern(choice: GoverningChoice): Promise<void>;
  byeLaws(): Promise<ByeLawState[]>;
  /** The open questions of the bye-law, with their readings (B0.27). */
  questions(): Promise<OpenQuestion[]>;
  sheets(): Promise<LibrarySheet[]>;
  store(sheet: unknown): Promise<{ id: string; version: number }>;
  version(sheet: string, version: number): Promise<unknown>;
  /** Attaches a library sheet's version, or updates to it, then re-reads the model. */
  attach(sheet: string, version: number, update: boolean, authority?: string): Promise<void>;
  /** Hands in a bye-law document, and gives its id. */
  upload(file: File): Promise<string>;
  research(ask: ResearchAsk): Promise<string>;
  job(job: string): Promise<JobRecord>;
  report(job: string): Promise<ResearchReport>;
}

const RulesContext = createContext<RulesServer | null>(null);

export function RulesProvider({ value, children }: { value: RulesServer; children: ReactNode }) {
  return <RulesContext.Provider value={value}>{children}</RulesContext.Provider>;
}

export function useRulesServer(): RulesServer | null {
  return useContext(RulesContext);
}
