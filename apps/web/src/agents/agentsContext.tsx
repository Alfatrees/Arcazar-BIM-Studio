/**
 * B0.7 module D: the server's agent routes for the open project, as the Arcazar AI panel uses
 * them. Given by the project screen.
 */
import { createContext, useContext, type ReactNode } from "react";
import type { ProposalShapes } from "../state/generated/core-api.js";
import type {
  AgentChange,
  AgentCall,
  AgentRecord,
  AgentRun,
  AgentTaskAsk,
  AgentTeam,
  AgentWork,
  Connected,
  ModelInfo,
  Picture,
  ServerClient,
} from "../state/server.js";

export type KeysServer = Pick<
  ServerClient,
  "aiSettings" | "putAiKey" | "testAiKey" | "removeAiKey" | "chooseAi" | "confirmCaps"
>;

export interface AgentsServer {
  model(): Promise<ModelInfo>;
  team(): Promise<AgentTeam>;
  write(agent: string | null, body: AgentChange): Promise<AgentRecord>;
  log(agent: string): Promise<AgentCall[]>;
  runs(): Promise<AgentRun[]>;
  /** The runs, also while Arcazar AI is switched off. */
  work(): Promise<AgentRun[]>;
  /** The same with why no AI may answer in this project (B0.29 R19). */
  look(): Promise<AgentWork>;
  /** The keys and caps of the person, for the steps of "Add a key" (B0.29 R20). */
  keys: KeysServer;
  answerInvitation(answered: boolean): Promise<void>;
  run(run: string): Promise<AgentRun>;
  start(request: string, tasks: AgentTaskAsk[]): Promise<AgentRun>;
  stop(run: string): Promise<AgentRun>;
  /** Makes a task's option the current one, and opens it on the screen. */
  keep(run: string, task: number, confirm: boolean): Promise<void>;
  discard(run: string, confirm: boolean): Promise<AgentRun>;
  /** Takes a Keep back, and opens the earlier option on the screen. */
  back(run: string): Promise<void>;
  /** Connects the person's own assistant to this project (R22). */
  connect(label: string): Promise<Connected>;
  picture(run: string, task: number): Promise<Picture>;
  /** A task's option in shapes and figures, for its ghost (B0.27 R17). */
  shapes(run: string, task: number): Promise<ProposalShapes>;
}

const AgentsContext = createContext<AgentsServer | null>(null);

export function AgentsProvider({ value, children }: { value: AgentsServer; children: ReactNode }) {
  return <AgentsContext.Provider value={value}>{children}</AgentsContext.Provider>;
}

export function useAgentsServer(): AgentsServer | null {
  return useContext(AgentsContext);
}
