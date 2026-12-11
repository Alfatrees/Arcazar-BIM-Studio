/**
 * B0.11 D2 (D-098): the open project's register on the server, for the Elements table: its
 * stored rows, and edits through the register's route.
 */
import { createContext, useContext, type ReactNode } from "react";
import type { ElementLine, ElementsPage, ServerChange } from "../state/server.js";

export interface Register {
  rows(needsInput: boolean): Promise<ElementsPage>;
  edit(lines: ElementLine[]): Promise<ServerChange>;
}

const RegisterContext = createContext<Register | null>(null);

export function RegisterProvider({ value, children }: { value: Register; children: ReactNode }) {
  return <RegisterContext.Provider value={value}>{children}</RegisterContext.Provider>;
}

export function useRegister(): Register | null {
  return useContext(RegisterContext);
}
