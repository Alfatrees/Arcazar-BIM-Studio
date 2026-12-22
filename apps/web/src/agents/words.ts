/**
 * B0.7 module D: the agents' work in plain words (R11). A tool not named here is shown by its
 * own name, so a new one is never hidden.
 */
import type { AgentRun, AgentTask } from "../state/server.js";

const TOOL: Record<string, string> = {
  "rules.permissible": "Reading what the bye-law allows",
  "rules.results": "Reading the rule results",
  "rules.table": "Reading the bye-law's values",
  "massing.propose": "Working out where elements can stand",
  "massing.apply": "Putting the elements in its option",
  "massing.met": "Comparing with what was asked",
  "option.check": "Checking the rules",
  "report.generate": "Making the report",
  children: "Looking at the elements",
  object: "Looking at an element",
  "object.set_parameter": "Changing an element",
  "object.delete": "Deleting an element",
  "task.finish": "Finishing",
  "team.assign": "Giving out tasks",
  "team.finish": "Recommending",
  "team.propose_agent": "Proposing a new agent",
  "check.rules": "Checking the rules",
  "check.request": "Comparing with what was asked",
};

export const toolWords = (tool: string): string => TOOL[tool] ?? tool;

export const ROLE: Record<string, string> = {
  supervisor: "Supervisor",
  worker: "Worker",
  verifier: "Rule verifier",
  checker: "Quality checker",
};

export const RUN_STATE: Record<AgentRun["state"], string> = {
  running: "Working",
  stopping: "Stopping",
  waiting: "Ready for you to choose",
  kept: "Kept",
  discarded: "Discarded",
  finished: "Finished",
  stopped: "Stopped",
  failed: "Could not finish",
};

/** What a task is doing, or how it ended. */
export function taskWords(task: AgentTask): string {
  if (task.state === "running") {
    if (task.last === null) return "Starting";
    return toolWords(task.last.tool);
  }
  if (task.state === "waiting") {
    return task.number === 0 ? "Waiting for the workers" : "Waiting for the report";
  }
  if (task.state === "done") return "Done";
  if (task.state === "stopped") return "Stopped";
  return task.error?.message ?? "Could not finish";
}

export const isBusy = (run: AgentRun): boolean =>
  run.state === "running" || run.state === "stopping";
