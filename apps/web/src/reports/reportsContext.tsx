/**
 * B0.8 module E: the server's report routes for the open project, as the Reports panel uses
 * them. Given by the project screen.
 */
import { createContext, useContext, type ReactNode } from "react";
import type { ReportRecord } from "../state/server.js";

export interface ReportsServer {
  start(): Promise<string>;
  list(): Promise<ReportRecord[]>;
  file(report: string, kind: "pdf" | "xlsx"): Promise<Blob>;
}

const ReportsContext = createContext<ReportsServer | null>(null);

export function ReportsProvider({
  value,
  children,
}: {
  value: ReportsServer;
  children: ReactNode;
}) {
  return <ReportsContext.Provider value={value}>{children}</ReportsContext.Provider>;
}

export function useReportsServer(): ReportsServer | null {
  return useContext(ReportsContext);
}
