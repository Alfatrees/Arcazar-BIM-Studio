/**
 * B0.7 module D: the agents' work in plain words (R11). A tool not named here is shown by its
 * own name without its marks, so a new one is never hidden.
 */
import type { AgentRun, AgentTask } from "../state/server.js";

/** Beside figures that rest on an answer of a person (B0.27 R13). */
export const ON_AN_ANSWER = "Some limits used here rest on your answer to an open question";

const TOOL: Record<string, string> = {
  "rules.permissible": "Reading what the bye-law allows",
  "rules.results": "Reading the rule results",
  "rules.table": "Reading the bye-law's values",
  "massing.propose": "Working out where elements can stand",
  "massing.apply": "Putting the elements in its option",
  "massing.met": "Comparing with what was asked",
  "option.check": "Checking the rules",
  "submission.check": "Listing what is left to do before the design is handed in",
  "report.generate": "Making the report",
  children: "Looking at the elements",
  object: "Looking at an element",
  "object.set_parameter": "Changing an element",
  "object.delete": "Deleting an element",
  "block.add": "Adding an element",
  "sketch.add": "Adding a sketch",
  "sketch.promote": "Turning a sketch into an element",
  "object.reparent": "Moving an element to another place in the project",
  "object.set_outline": "Changing an outline",
  "object.set_properties": "Changing an element's properties",
  "object.transform": "Moving or turning an element",
  "level.add": "Adding a level",
  "view.add_section": "Drawing a section line",
  "grid.set": "Setting the grid",
  "grid.propose": "Working out a grid",
  "space.add": "Adding a room",
  "space.place": "Placing a room",
  "space.reshape": "Reshaping a room",
  "space.link": "Linking rooms",
  "zone.add": "Adding a zone",
  "adjacency.set": "Setting which rooms stand together",
  "programme.set": "Changing the programme",
  "programme.propose": "Reading rooms from the brief",
  "property.define": "Adding a property",
  "property.retire": "Retiring a property",
  "lod.set_target": "Setting the level of detail",
  site_totals: "Reading the site's figures",
  history: "Reading the history",
  site: "Looking at the site",
  project: "Reading the project's details",
  elements: "Reading the list of elements",
  readiness: "Reading what is still missing",
  definitions: "Reading the properties there are",
  element_properties: "Reading an element's properties",
  space: "Looking at a room",
  grid: "Looking at the grid",
  "programme.from_template": "Reading a programme template",
  "programme.totals": "Reading the programme's figures",
  "programme.comparison": "Comparing the programme with the design",
  "adjacency.score": "Scoring which rooms stand together",
  "layout.check": "Checking the layout",
  templates: "Reading the templates",
  relations: "Reading how elements are related",
  space_types: "Reading the types of room",
  "site.sides": "Reading the sides of the plot",
  views: "Reading the views of the project",
  layers: "Reading the layers",
  "view.drawing": "Looking at an elevation or a section",
  "view.plan": "Looking at a plan",
  "rules.envelope": "Reading the buildable shape",
  "rules.check": "Comparing the design with the bye-law",
  "rules.governing": "Reading which bye-law governs",
  "task.finish": "Finishing",
  "team.assign": "Giving out tasks",
  "team.finish": "Recommending",
  "team.propose_agent": "Proposing a new agent",
  "check.rules": "Checking the rules",
  "check.request": "Comparing with what was asked",
};

export const toolWords = (tool: string): string => TOOL[tool] ?? tool.replace(/[._]/g, " ");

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
    if (task.number !== 0 && task.last === null) return "Waiting for an earlier task";
    return task.number === 0 ? "Waiting for the workers" : "Waiting for the report";
  }
  if (task.state === "done") {
    return task.result?.passed === false ? "Done, with something to look at" : "Done";
  }
  if (task.state === "stopped") return "Stopped";
  return task.error?.message ?? "Could not finish";
}

/** Whether a task made an option that can be looked at. */
export const offered = (t: AgentTask): boolean =>
  t.number > 0 && t.option !== null && (t.state === "done" || t.result?.incomplete === true);

export const isBusy = (run: AgentRun): boolean =>
  run.state === "running" || run.state === "stopping";

/** A time of the server, as the person's computer writes it. */
export const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

/** A request in one line: a whole brief may be one. */
export const inShort = (request: string): string => {
  const line = request.replace(/\s+/g, " ").trim();
  return line.length > 160 ? `${line.slice(0, 159).trimEnd()}…` : line;
};

export const UNSAVED = "Your last changes are still being saved. Try again in a moment.";
