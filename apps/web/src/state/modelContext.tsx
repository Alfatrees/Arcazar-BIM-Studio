/**
 * B0.5 T18 to T20: the open project's model for the plan, the 3D view and the panels. Absent
 * outside a project (the design gallery), where they show their empty state.
 */
import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import type {
  QueryName,
  RawCommand,
  TableAnswer,
  TableRequest,
  WriteTableRequest,
} from "./generated/core-api.js";
import type { ModelSnapshot, ModelView } from "./modelView.js";
import type { FreeFunction } from "./worker/protocol.js";

export interface ModelTools {
  view: ModelView;
  /** Applies one command through the state link. Rejects with the core's refusal. */
  apply: (command: RawCommand) => Promise<unknown>;
  /** One of the core's named questions, asked in order with the commands applied. */
  query: <A>(name: QueryName, args: unknown) => Promise<A>;
  /** One of the core's free functions, such as `measure` or `angle`. */
  call: <A>(fn: FreeFunction, request: unknown) => Promise<A>;
  /** The cells of a CSV or XLSX file, or of pasted text, read on this computer (B0.15). */
  readTable: (bytes: Uint8Array, request: TableRequest) => Promise<TableAnswer>;
  /** A CSV or XLSX file of the programme. */
  writeTable: (request: WriteTableRequest) => Promise<Uint8Array>;
}

const ModelContext = createContext<ModelTools | null>(null);

export function ModelProvider({ tools, children }: { tools: ModelTools; children: ReactNode }) {
  return <ModelContext.Provider value={tools}>{children}</ModelContext.Provider>;
}

export function useModelTools(): ModelTools | null {
  return useContext(ModelContext);
}

const nothing = () => () => undefined;

/** The latest snapshot of the model, or null before the first. */
export function useSnapshot(): ModelSnapshot | null {
  const tools = useContext(ModelContext);
  return useSyncExternalStore(
    tools === null ? nothing : (l) => tools.view.subscribe(l),
    () => tools?.view.current() ?? null,
  );
}
