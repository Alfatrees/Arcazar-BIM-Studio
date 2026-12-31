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
  // What no agent has: a person's, and what only the screen asks (B0.29 R10).
  "project.set_info": "Changing the project's details",
  "project.set_stage": "Setting the stage of the project",
  "project.set_drawing_scale": "Setting the drawing scale",
  "project.upgrade_catalogue": "Taking a newer list of properties",
  "property.confirm": "Confirming a property's value",
  "rules.answer": "Answering an open question of the bye-law",
  "rules.attach": "Choosing the bye-law of the project",
  "rules.confirm": "Confirming a bye-law value",
  "rules.correct": "Correcting a bye-law value",
  "rules.detach": "Taking the bye-law away",
  "rules.govern": "Deciding which bye-law governs",
  "rules.mark_unverified": "Marking a bye-law value as unverified",
  "rules.restore": "Putting an earlier bye-law value back",
  "rules.set_facts": "Giving the facts of the plot for the bye-law",
  "rules.update": "Taking a newer version of the bye-law",
  "site.set_bend": "Setting the bend of a side of the plot",
  "site.set_edge": "Setting an edge of the plot",
  "site.set_front": "Marking the front of the plot",
  "site.set_location": "Placing the project on the map",
  "site.set_plot": "Drawing the plot",
  "site.set_side": "Changing a side of the plot",
  "layer.keep_set": "Keeping a set of layers",
  "layer.lock": "Locking or unlocking a layer",
  "view.delete": "Deleting a view",
  "view.set": "Changing a view",
  options: "Listing the options",
  steps: "Listing the steps to undo and redo",
  show: "Drawing the elements on the screen",
  read: "Reading a size as it is typed",
  read_property: "Reading a property as it is typed",
  "programme.read_table": "Reading a pasted programme",
  "programme.difference": "Comparing two programmes",
  "programme.table": "Showing the programme as a table",
  "planning.conflicts": "Showing where rooms clash",
  "planning.snap": "Snapping a room to its neighbours",
  "planning.snap_move": "Snapping a room while it is moved",
  "grid.start": "Beginning a grid from the plan",
  links: "Showing the links between rooms",
  fingerprints: "Comparing the state of the model",
  pin: "Showing the place on the map",
  kind_definitions: "Listing the properties of each kind of element",
  report_data: "Collecting the figures of a report",
  drawing: "Drawing a sheet",
  "rules.load": "Opening a rule sheet",
  "rules.resolve": "Working out which rules hold",
  "rules.room_minimum": "Showing the least size of a room",
  "rules.update_preview": "Showing what a newer bye-law changes",
  "annotations.plan": "Placing the labels of a plan",
  "annotations.sheet": "Placing the texts of a sheet",
  "massing.look": "Showing the massing and its limits",
  "proposal.shapes": "Showing a proposal over the design",
  "proposal.difference": "Showing what a proposal changes",
};

/** The tool of a tool server (B0.29 R11) says whose it is. */
const OUTSIDE = /^outside\.([a-z0-9]+)\.(.+)$/;

export const toolWords = (tool: string): string => {
  const [, server, own] = OUTSIDE.exec(tool) ?? [];
  if (server !== undefined && own !== undefined) return `Asking ${own} of the server ${server}`;
  return TOOL[tool] ?? tool.replace(/[._]/g, " ");
};

const PROVIDER: Record<string, string> = {
  anthropic: "Anthropic, by your key",
  "claude-code": "Anthropic, by your Claude plan",
  fake: "The test model, on this computer",
};
/** Whom a model belongs to, and who pays. */
export const providerWords = (provider: string): string => PROVIDER[provider] ?? provider;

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

/** Where a run stands. Work that nobody was given, for a reason the supervisor told, did not fail
 * on the way: it was never begun (B0 backlog 175). */
export const runWords = (run: AgentRun): string =>
  run.state === "failed" && run.explanation != null ? "Nothing was done" : RUN_STATE[run.state];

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

/** The words an answer opens with, and what is folded under them when it is long (B0.26 F26). */
const OPENS = 320;
export function opening(text: string): [short: string, rest: string] {
  if (text.length <= OPENS * 1.5) return [text, ""];
  const ends = [...text.matchAll(/(?<!\b\d{1,3})[.!?]\s+(?=[A-Z“"]|\d{1,3}\.\s)/g)].map(
    (m) => m.index + 1,
  );
  const at = ends.filter((e) => e <= OPENS).at(-1) ?? ends[0];
  return at === undefined ? [text, ""] : [text.slice(0, at), text.slice(at).trim()];
}

/** The figures of a request that no check covers, in one sentence (B0.26 F27): a brief has many,
 * such as the ages of a family. */
export function together(odd: string[]): string[] {
  const figures = odd.map((o) => /^You wrote "(.+)", and no check covers it$/.exec(o)?.[1]);
  const said = figures.filter((f) => f !== undefined);
  if (said.length < 2) return odd;
  const list = said.map((f) => `"${f}"`).join(", ");
  return [
    ...odd.filter((_, i) => figures[i] === undefined),
    `No check covers these figures of yours: ${list}`,
  ];
}

/** The notes that stand on most rows of a brief: said once beneath them (B0.26 F29). */
export function shared(rows: { notes: string[] }[]): string[] {
  const all = [...new Set(rows.flatMap((r) => r.notes))];
  const on = (n: string) => rows.filter((r) => r.notes.includes(n)).length;
  return all.filter((n) => on(n) > 2 && on(n) * 2 > rows.length);
}

/** Nobody was given work: a question, most often, which no agent answers in words (B0.26 F51). */
export const NO_WORK =
  "If this was a question: Arcazar AI explains broken rules, but does not answer other questions yet. The figures of the design stand in Elements, Rooms and Rules. To have something made or changed, say what.";
export const noWork = (run: AgentRun): boolean =>
  run.state === "failed" &&
  run.error === null &&
  run.source === "panel" &&
  (run.tasks ?? []).every((t) => t.number === 0);

export const UNSAVED = "Your last changes are still being saved. Try again in a moment.";
