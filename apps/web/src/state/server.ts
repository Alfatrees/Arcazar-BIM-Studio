/**
 * The server, as the browser calls it (B0.4 routes, `/api/v1`). Every call carries the session's
 * token. A refusal arrives as a `ServerError` with the server's own code and plain message; a
 * request that never reached the server is a `ServerError` with status 0.
 */
import type {
  AnswerFigure,
  Base,
  Entry,
  ErrorCode,
  GoverningRule,
  Header,
  RawCommand,
  Row,
  SheetChange,
  Value,
  ProposalShapes,
} from "./generated/core-api.js";
import type { ShownLength } from "./units.js";

/** The core's error codes: the server answers a change the core refuses with one of them. A
 * record, so the type check fails if the core gains a code and this list does not. */
const CORE_CODES: Record<ErrorCode, true> = {
  UnknownCommand: true,
  UnknownIdentity: true,
  DuplicateIdentity: true,
  InvalidArgument: true,
  InvalidGeometry: true,
  WrongParent: true,
  NothingToUndo: true,
  NothingToRedo: true,
  UnsupportedFormatVersion: true,
  UnitsNeeded: true,
  UnreadableFile: true,
};

/** A failed call: `status` 0 means no connection; otherwise the server's status and words. */
export class ServerError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    /** The core module's own code of a refusal, such as `core.model.rules_authority_needed`. */
    readonly module?: string,
    /** What the server adds to its words, such as the reasons to look at before keeping. */
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ServerError";
  }

  /** The server's core refused the change itself (B0.5 review, finding 5): it is invalid, and
   * sending it again is useless. Only this drops a queued change. */
  get refused(): boolean {
    return this.status === 422 && Object.hasOwn(CORE_CODES, this.code);
  }

  /** The server already holds a change with this client id: it was stored before. */
  get stored(): boolean {
    return this.status === 409 && this.code === "already_stored";
  }

  /** An undo or a redo that would no longer act on the entry it names. */
  get conflict(): boolean {
    return this.status === 409 && (this.code === "undo_conflict" || this.code === "redo_conflict");
  }

  /** The server runs another engine than this page (B0.14 R18): only a reload mends it. */
  get engineMismatch(): boolean {
    return this.status === 409 && this.code === "core.api.engine_mismatch";
  }

  /** The server understood the request and will not answer it as asked (a 4xx other than an
   * ended sign-in, a timeout or "too many"): opening a project it does not find, for example. */
  get clientError(): boolean {
    return this.status >= 400 && this.status < 500 && ![401, 408, 429].includes(this.status);
  }

  /** The sign-in has ended or was never valid. */
  get signedOut(): boolean {
    return this.status === 401;
  }
}

/** Who is signed in. In B0 the account is the person (B0.4 specification section 10). */
export interface Me {
  account: string;
  user: string;
  email: string;
  name: string;
}

export interface ProjectRecord {
  id: string;
  /** The project's number in its account, from 1, given by the server (B0.13 R15). */
  project_number: number;
  name: string;
  location_summary: string;
  current_option: string;
  state: "active" | "archived";
  created_at: string;
}

/** An option's latest saved state, the entries after it, and the core's hash of the result. */
export interface ServerState {
  option: string;
  sequence: number;
  saved_sequence: number;
  saved_state: unknown;
  entries: Entry[];
  state_hash: string;
}

/** The same with the parts for the core as one JSON text, which is handed on as it is. Read and
 * written here, 4.0 would become 4, and the core would give another hash than the server's. A
 * project on an earlier catalogue than the one in this page's core brings its own (B1.22 R31). */
export interface ServerText extends Omit<ServerState, "saved_state" | "entries"> {
  model: string;
}

/** The server's answer to a command, undo or redo: the entry it stored and the hash after it. */
export interface ServerChange {
  sequence: number;
  option: string;
  entry: Entry;
  state_hash: string;
  /** The client id sent with the change, echoed. */
  client?: string;
  /** The change was saved, but its rule results could not be computed or stored (B0.6
   * module G): the code and words to show. */
  problem?: { code: string; message: string };
}

/** One finding of the self-audit (B0.9). */
export interface Issue {
  id: string;
  number: number;
  /** What is wrong, in one sentence. */
  title: string;
  check: string;
  module: string;
  kind: "project" | "content" | "application" | "outside";
  severity: "high" | "medium" | "low";
  option: string | null;
  /** The report, agent run, task or job it is about. */
  subject: string | null;
  /** Where it stands: an element's identity, `site`, or a name of the application's own. */
  place: string;
  evidence: {
    name: string | null;
    found: string;
    expected: string;
    /** What it would take, where the application cannot put it right. */
    needs: string | null;
    since: number | null;
    /** The last change before the fault at which the design opens. */
    earlier: number | null;
  };
  repairable: "yes" | "partly" | "no";
  state:
    | "open"
    | "fixing"
    | "proposed"
    | "partly fixed"
    | "not fixed"
    | "fixed"
    | "dismissed"
    | "reopened";
  dismissed_because: string | null;
  times_reopened: number;
  found_at: string;
  changed_at: string;
  fixed_at: string | null;
}

export interface IssueMessage {
  row: number;
  issue: string;
  number: number;
  severity: Issue["severity"];
  state: string;
  words: string;
  at: string;
}

export interface IssueList {
  audit: {
    on: boolean;
    /** Switched off by the operator: Settings cannot switch it on. */
    by_operator: boolean;
    /** The agent runs and reports the last finished audit had looked at. */
    seen: string[];
    last: {
      state: "running" | "done" | "failed" | "stopped";
      reason: string;
      began_at: string;
      finished_at: string | null;
    } | null;
  };
  open: number;
  /** The option the project opens on. */
  option: string | null;
  issues: Issue[];
  /** The newest twenty, newest first. */
  messages: IssueMessage[];
}

/** A repair: worked out by Fix and report, carried out only when a person keeps it. */
export interface Repair {
  id: string;
  issue: string;
  state: "running" | "proposed" | "kept" | "refused" | "not fixed";
  act: { name: string; words: string } | null;
  after: { words: string; partly: boolean } | null;
  steps: { words: string }[] | null;
  reason: string | null;
  created_at: string;
  finished_at: string | null;
}

export interface IssueDetail {
  issue: Issue;
  messages: Pick<IssueMessage, "row" | "state" | "words" | "at">[];
  repairs: Repair[];
}

/** The issues of a project in figures (R16). */
export interface IssueCounts {
  found: number;
  fixed: number;
  fixed_first_time: number;
  reopened: number;
  /** From found to fixed, on average; null while nothing is fixed. */
  seconds_to_fix: number | null;
}

export interface ReadyEntry {
  words: string;
  source: { module: string; where: string };
  element?: string;
  issue?: number;
}

/** What to look at before a design is handed in: advice, made without an AI model. */
export interface ReadyList {
  advice: string;
  missing: ReadyEntry[];
  broken: ReadyEntry[];
  not_checked: ReadyEntry[];
}

/** The self-audit of the account; `by_operator` when only the operator can switch it on. */
export interface AuditSwitch {
  on: boolean;
  by_operator: boolean;
}

/** One sheet of the account's rule sheet library, with its versions (B0.6 module F). */
export interface LibrarySheet {
  id: string;
  sheet: string;
  authority: string;
  use_type: string;
  test_only: boolean;
  versions: { version: number; sheet_version: string }[];
}

/** An authority of a state held, nearest first, with its distance from the pin in metres. */
export interface NearAuthority {
  name: string;
  aliases: string[];
  kind: "development" | "industrial" | "special_area";
  distance: number | null;
}

/** What governs a project and what a person may choose (B0.20, `GET .../governing`). */
export interface Governing {
  sequence: number;
  pin: boolean;
  states: {
    name: string;
    other_regulations: string;
    /** The pin is so near the edge that the person says which state it is in. */
    ask: boolean;
    authorities: NearAuthority[];
    uses: { use: string; category: string }[];
  }[];
  proposed: { state: string; name: string; kind: NearAuthority["kind"] } | null;
  governing: {
    authority: string;
    sheet: string;
    use: string;
    version: string;
    confirmed: string[];
  } | null;
  /** A sheet of the person's own governs, in place of the one shipped for its use. */
  own: boolean;
  /** `corrects`: what the version in force has wrong, in the newer sheet's words. */
  update: { version: string; corrects: string[]; changes: SheetChange[] } | null;
  problem: { code: string; message: string } | null;
}

/** A person's choice of what governs. */
export interface GoverningChoice {
  authority: string;
  use: string;
  state?: string;
  unlisted?: boolean;
  version?: string;
  sequence?: number;
  drop_confirmed?: boolean;
  replace_own?: boolean;
}

/** The bye-law database (B0.20, `GET /bye-laws`). */
export interface ByeLawState {
  name: string;
  other_regulations: string;
  authorities: { name: string; kind: NearAuthority["kind"] }[];
  sheets: { id: string; use: string; category: string; version: string; shipped: boolean }[];
}

/** A value of a sheet with who reviewed it, or in its note why it is still open. */
export type Reviewed = Pick<Value, "key" | "status" | "confirmed_by" | "confirmed_on" | "note">;

/** One sheet of the database, its values row by row in words. */
export interface ByeLawSheet {
  header: Header;
  rules: GoverningRule[];
  values: Reviewed[];
}

/** A point on which the bye-law prints two figures or two wordings (B0.27 R12): each part is
 * answered by itself. A settled one keeps its reasons, and may still be answered (D-211). */
export interface OpenQuestion {
  id: string;
  number: number;
  title: string;
  text: string;
  clauses: string[];
  sheets?: string[];
  note?: string;
  order?: string;
  item?: number;
  settled?: boolean;
  parts: {
    id: string;
    text?: string;
    readings: {
      id: string;
      words: string;
      figures: AnswerFigure[];
      sheet_stands_on_it?: boolean;
    }[];
  }[];
}

/** An order held in English beside its original (B0.27 R15). */
export interface OrderNamed {
  id: string;
  order: string;
  date: string;
  title: string;
  language: string;
  url: string;
}

export interface OrderShown extends OrderNamed {
  page_count: number;
  /** This server holds the wording; it is kept outside the application's own files. */
  held: boolean;
  text: {
    opening: string;
    items: { number: number; clause: string; pages: number[]; question: string; answer: string }[];
    closing: string;
    translated_by: string;
    checked_by: string | null;
    translated_on: string;
  } | null;
}

/** What a person asks research for (B0.6 module I). */
export interface ResearchAsk {
  state: string;
  city: string;
  category: string;
  authority?: string;
  upload?: string;
}

/** A job as the server shows it. */
export interface JobRecord {
  id: string;
  kind: string;
  state: "queued" | "running" | "succeeded" | "failed" | "cancelled";
  attempts: number;
  max_attempts: number;
  error: string | null;
  has_result: boolean;
}

/** One feasibility report of the project (B0.8 module D2): its state, and for a failed one
 * the error in plain words. Out of date means the model has changed since it was made. */
export interface ReportRecord {
  id: string;
  state: "running" | "done" | "failed" | "out of date";
  option: string | null;
  sequence: number | null;
  error: { code: string; message: string } | null;
  created_at: string;
}

/** The report of a research job: the sheet found, and what was not found with the reason. */
export interface ResearchReport {
  sheet: unknown;
  not_found: { key: string; reason: string; code?: string }[];
  /** The topics without any value; missing in a report made before B0.26. */
  nothing?: { topic: string; reason: string }[];
  links_checked: { url: string; opened: boolean }[];
  usage: { calls: number; tokens: number; cost_usd: string };
  stopped: string | null;
}

/** What an undo or a redo sends: its own client id, and the command entry it means, by sequence
 * or by that command's client id. The server applies it only if that is the entry it would act
 * on now (B0.5 review, findings 3 and 10). */
export interface StepTarget {
  client: string;
  target?: number;
  target_client?: string;
}

/** Entries after a sequence, with the client ids stored beside them. */
export interface HistoryPage {
  entries: Entry[];
  clients: { sequence: number; client: string }[];
}

/** What the state link needs of the server for one project. */
/** The stored register of one option (B0.11, `GET /projects/<p>/elements`). */
export interface ElementsPage {
  option: string;
  rows: Row[];
  /** `server.register.stale` while the table is out of date. */
  problem?: { code: string; message: string };
}

/** One line of an edit through the register's route: the element's `changed_at` as read. */
export interface ElementLine {
  element: string;
  property: string;
  value: unknown;
  changed_at: number;
}

/** Which AI model the server has: none, the scripted test model, or a real one (B0.7). */
export interface ModelInfo {
  kind: "none" | "test" | "own-plan" | "real";
  /** Whether it can answer now, as far as the server knows; else a code, and when that ends. */
  ready: boolean;
  reason: string | null;
  until: string | null;
  /** Whether this person put the invitation to connect an AI away (B0.29 R21). */
  invitation_answered: boolean;
  limits: {
    run_tokens: number;
    run_rupees: number;
    tasks: number;
    rounds: number;
    side_by_side: number;
    steps: number;
  };
}

/** The runs of a project, and why no AI may answer in it, in this project alone (B0.29 R19). */
export interface AgentWork {
  reason: string | null;
  until: string | null;
  runs: AgentRun[];
}

/** A stored key as the screen may have it: never more than its last four signs (B0.29 R4). */
export interface AiKey {
  provider: string;
  last_four: string;
  added_by: string | null;
  added_at: string;
  test: "ok" | "refused" | null;
  tested_at: string | null;
  last_used_at: string | null;
}

/** What a person chose; null: as the server has it. */
export interface AiChoice {
  pays: "plan" | "key" | null;
  model: string | null;
  spare: string | null;
  thought: string | null;
  reply_tokens: number | null;
}

export interface AiCaps {
  run: number;
  day: number;
  month: number;
}

/** The AI settings of an account (B0.29 R6, R9). */
export interface AiSettingsAnswer extends AiChoice {
  /** Whether this server has a safe place for a key. */
  keeps_keys: boolean;
  keys: AiKey[];
  /** Whether a Claude plan was switched on at the start of the application. */
  plan: boolean;
  usual: { model: string; thought: string; reply_tokens: number };
  caps: AiCaps & { confirmed_at: string | null; most_run: number };
  models: { id: string; name: string; rupees_in: number; rupees_out: number }[];
  thoughts: string[];
  prices_of: string;
  rupees_per_dollar: number;
  /** What a search of the web costs a key, where one is made. */
  rupees_search?: number | null;
}

export interface AiUsageSum {
  /** Two projects may have one name. */
  id: string;
  name: string;
  calls: number;
  tokens: number;
  rupees: string;
}

/** What the agents used in a month (B0.29 R8). All rupees are estimates. */
export interface AiUsage {
  month: string;
  month_rupees: string;
  cap: number | null;
  near: boolean;
  sums: Record<"day" | "agent" | "project_name", AiUsageSum[]>;
  rows: { not_told: number }[];
}

export interface AgentRecord {
  id: string;
  version: string;
  role: "supervisor" | "worker" | "verifier" | "checker";
  name: string;
  purpose: string;
  method: string;
  tools: string[];
  steps: number;
  built_in: boolean;
  enabled: boolean;
  made_by: "person" | "agent" | null;
  /** The person's own rules, apart from the instructions (B0.27 R9). */
  rules: string[];
  /** The most tokens of one task; none: the cap of the whole work. */
  tokens: number | null;
  /** Its version, counted from 1. */
  number: number;
  /** What a person chose for it alone; none: as the team (B0.29 R9). */
  model: string | null;
  thought: string | null;
  reply_tokens: number | null;
}

/** What a version of an agent holds (B0.27 R9). */
export type AgentContent = Pick<
  AgentRecord,
  "name" | "purpose" | "method" | "rules" | "tools" | "steps" | "tokens"
>;
/** Which model it thinks with, and how: chosen in the settings (B0.29 R9). */
export type AgentThinks = Pick<AgentRecord, "model" | "thought" | "reply_tokens">;

export interface AgentVersion extends AgentContent {
  number: number;
  enabled: boolean;
  original: boolean;
  /** Who wrote it, and when; none for the file of a built-in agent. */
  author: string | null;
  made_by: "person" | "agent" | null;
  at: string | null;
  /** The version whose content was taken again. */
  back: number | null;
  changed: (keyof AgentContent | keyof AgentThinks | "enabled")[];
}

/** An agent's workspace. */
export interface AgentSpace {
  agent: AgentRecord;
  /** A checker: it is code, and there is nothing of it to change. */
  fixed: boolean;
  /** The tools it may be given. */
  tools: string[];
  /** The steps of its part, which are always its own. */
  own_steps: { name: string; description: string }[];
  limits: {
    steps: { least: number; most: number };
    tokens: { least: number; most: number };
    rules: number;
  };
  /** The newest first. */
  versions: AgentVersion[];
}

/** What a person writes of an agent; an empty method is the server's plain one. */
export type AgentBody = Pick<AgentRecord, "name" | "purpose" | "method" | "tools" | "enabled">;
/** A change of an agent names the version it was written from. */
export type AgentChange = AgentBody & { base?: number };

export interface AgentTeam {
  agents: AgentRecord[];
  /** The tools a person may tick. */
  tools: { name: string; description: string; writes: boolean }[];
  faults: { code: string; file: string; message: string }[];
}

/** One agent in the table of agents and tools: each tool as "always", "on", "off", or the reason
 * why it never has it. */
export interface PermissionAgent {
  id: string;
  name: string;
  enabled: boolean;
  number: number;
  may: Record<string, string>;
}

export interface PermissionTable {
  agents: PermissionAgent[];
  /** The label says whose a tool is: "person", "screen", "team", "work", or an agent's. */
  tools: { name: string; label: string; proposes: boolean }[];
  reasons: Record<string, string>;
  /** Agents left out because their file is faulty. */
  faults: AgentTeam["faults"];
}

/** A field of a tool server's tool, by its path; a heading stands over the fields in it. */
export interface ServerField {
  path: string;
  heading: boolean;
  needed: boolean;
  kinds: string[];
  /** Of a list: what stands in it. */
  of: string[];
  choices: (string | number | boolean | null)[];
  description: string;
  /** Nobody can say beforehand what will stand in it. */
  anything: boolean;
}

/** A tool of a tool server (B0.29 R11 to R13): what it says of itself, and what is allowed. */
export interface ServerTool {
  name: string;
  description: string;
  fields: ServerField[];
  /** Names the tool that the person saw. */
  fingerprint: string;
  changed: boolean;
  allowed: string[];
  agents: string[];
}

export interface ToolServer {
  id: string;
  name: string;
  address: string;
  inward: boolean;
  sign_in: boolean;
  added_by: string | null;
  added_at: string;
  looked_at: string;
  left_out: { name: string; why: string }[];
  tools: ServerTool[];
}

export interface ToolServers {
  /** Whether a server beside this one may be allowed at all: only on a person's own computer. */
  may_be_inward: boolean;
  keeps_sign_ins: boolean;
  workers: { id: string; name: string; enabled: boolean }[];
  servers: ToolServer[];
}

export interface NewToolServer {
  name: string;
  address: string;
  sign_in: string | null;
  inward: boolean;
}

/** One request to a provider, as the last run or the last research sent it (B0.29 R14). */
export interface AiSent {
  id: string;
  agent: string;
  task: number | null;
  step: number | null;
  provider: string;
  model: string;
  at: string;
}

export interface AiPrivacy {
  off: boolean;
  keep_days: number;
  run: {
    id: string;
    request: string;
    at: string;
    sent: AiSent[];
    servers: {
      agent: string;
      task: number;
      step: number;
      tool: string;
      /** None when the server was removed since. */
      server: string | null;
      arguments: Record<string, unknown>;
      at: string;
    }[];
  } | null;
  research: AiSent[];
}

/** A talk whose words are kept (B0.29 R15). */
export interface Talk {
  id: string;
  request: string;
  outside: boolean;
  /** Only a talk that is over can be deleted. */
  over: boolean;
  tasks: number;
  at: string;
}

/** A line of the log (B0.29 R16). */
export interface AiLogLine {
  id: string;
  at: string;
  kind: "run" | "task" | "model" | "tool" | "server";
  agent: string;
  what: string;
  outcome: string;
  reason: string | null;
  run: string | null;
  tokens_in: number | null;
  tokens_out: number | null;
}

export interface AiLogWanted {
  agent?: string;
  kind?: AiLogLine["kind"];
  wrong?: boolean;
  since?: string;
  until?: string;
}

export interface AgentTaskAsk {
  agent: string;
  title: string;
  text: string;
  asked?: { blocks?: number; floors?: number; most_floors?: number; least_share?: number };
}

interface Fault {
  code: string;
  message: string;
}

/** The rows read from a brief (B0.15 R21): each with the words it came from. */
export interface BriefResult {
  /** The areas are the core's, m²: of all the rooms of the row together. */
  added: {
    name: string;
    type: string;
    count: number;
    area: number;
    words: string;
    notes: string[];
  }[];
  refused: { words: string; why: string }[];
  /** The share the brief gives, from 0 to 1. */
  circulation: number | null;
  /** The work read the brief and made nothing else. */
  alone: boolean;
}

export interface AgentTask {
  number: number;
  agent: string;
  agent_name: string;
  title: string;
  state: "running" | "waiting" | "done" | "failed" | "stopped";
  steps: number;
  last: { step: number; tool: string; state: string } | null;
  option: string | null;
  recommended: boolean;
  /** The option went on after its check: its figures are of an earlier state. */
  changed_since?: boolean;
  result: {
    summary?: string | null;
    /** What an agent says that could have changed the design and did not. */
    explanation?: string;
    passed?: boolean;
    findings?: string[];
    /** For each finding: what is used, what is allowed and the clause, or none. */
    reasons?: (string | null)[];
    unchecked?: string[];
    /** What a person should know that fails no design. */
    notes?: string[];
    /** What is odd though no rule forbids it: Keep asks about it first. */
    odd?: string[];
    /** The task stopped early; this is what it had made. */
    incomplete?: boolean;
    unverified?: boolean;
    /** A figure used rests on a person's answer (B0.27 R13). */
    by_answer?: boolean;
    figures?: {
      elements: number;
      floors?: { elements: number; floors: number; floor_height: number | null }[];
      floor_area: number;
      share: number | null;
    } | null;
    /** Each limit beside what is used, m² or m; none without a bye-law. */
    limits?: Record<
      "coverage" | "far" | "height",
      {
        used: number;
        limit: number | null;
        outcome: string;
        /** Of the built-up area alone: the floor area ratio, and the one the bye-law allows. */
        ratio?: number | null;
        base_ratio?: number | null;
      }
    > | null;
    /** Whether everything asked for is there, and what is not: the last of the findings. */
    met?: boolean;
    unmet?: string[];
    /** What was read from a brief into the programme; none for other work. */
    programme?: BriefResult;
  } | null;
  error: Fault | null;
}

/** A run; its tasks, usage and model only when read by itself. */
export interface AgentRun {
  id: string;
  request: string;
  state:
    "running" | "stopping" | "waiting" | "kept" | "discarded" | "finished" | "stopped" | "failed";
  /** `outside`: the work of the person's own assistant (R22). */
  source: "panel" | "outside";
  /** A connection past its days: it opens nothing any more, and can still be ended. */
  expired?: boolean;
  /** Of a connection: the assistant has called; it has no call left. */
  used?: boolean;
  used_up?: boolean;
  summary: string | null;
  /** What came of the work, counted by the server and not told by an agent. */
  headline?: string | null;
  /** Why nobody was given work, in the supervisor's own checked words. */
  explanation?: string | null;
  /** Figures of the person's own words that no check covered. */
  not_looked_at?: string[];
  /** The option kept from this run is the current one, and the earlier one can come back. */
  can_go_back?: boolean;
  error: Fault | null;
  created_at: string;
  tasks?: AgentTask[];
  usage?: { calls: number; tokens: number; most_tokens: number };
  test_model?: boolean;
  /** The person's own Claude plan does the thinking (B0.25). */
  own_plan?: boolean;
  /** The agent this run tries, as it was being written (B0.27 R10). */
  trial?: string | null;
}

/** A new connection of the person's own assistant. The token is in this answer only. */
export interface Connected {
  address: string;
  token: string;
  days: number;
  run: AgentRun;
}

export interface AgentCall {
  run: string;
  task: number;
  title: string;
  step: number;
  call: number;
  tool: string;
  state: "running" | "waiting" | "done" | "refused";
  arguments: Record<string, unknown> | null;
  /** Of a tool server's tool: whether the call went out. */
  sent: boolean | null;
  error: Fault | null;
  at: string;
}

/** The core's drawing of an option, in millimetres with y upwards. */
export interface Picture {
  frame_mm: [number, number];
  lines: { layer: string; from: [number, number]; to: [number, number] }[];
  faces: { layer: string; points: [number, number][] }[];
}

export interface ProjectServer {
  /** The first message of a project's link: the page's engine version, refused with
   * `core.api.engine_mismatch` when the server's core does not work with it (B0.14 R18). */
  handshake(project: string, engine: string): Promise<unknown>;
  state(project: string): Promise<ServerState | ServerText>;
  /** One command, made on `base`, the state the browser last saw (B0.14 R29). */
  command(project: string, command: RawCommand, client: string, base?: Base): Promise<ServerChange>;
  undo(project: string, step: StepTarget): Promise<ServerChange>;
  redo(project: string, step: StepTarget): Promise<ServerChange>;
  /** Entries after `after`, in order. */
  history(project: string, after: number): Promise<Entry[]>;
  /** Entries after `after`, in order, with their client ids. */
  stored(project: string, after: number): Promise<HistoryPage>;
}

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

function logQuery(wanted: AiLogWanted, after?: string): string {
  const asked = Object.entries({ ...wanted, after }).filter(([, v]) => v !== undefined);
  return new URLSearchParams(asked.map(([k, v]) => [k, String(v)])).toString();
}

/** The installed application on this computer (B1.22 R34). */
export interface ThisComputerInfo {
  folder: string;
  /** What the folder holds, and what its disk has free, in bytes. */
  bytes: number;
  free: number;
  /** None when it runs from the sources. */
  version: string | null;
  address: string;
}

/** The server's routes for a signed-in person. */
export class ServerClient implements ProjectServer {
  constructor(
    private token: string,
    private readonly fetcher: Fetcher = (u, i) => fetch(u, i),
    private readonly base = "/api/v1",
    /** Gets a new token when the server no longer takes this one, where no person is needed for
     * it: the installed application, whose server may have been started again (B1.22 R22). */
    private readonly renew?: () => Promise<string>,
  ) {}

  private renewing: Promise<string> | null = null;

  /** One request with the token; once more with a new one, if this one has ended. */
  private async send(
    path: string,
    init: Omit<RequestInit, "headers"> & { headers?: Record<string, string> } = {},
  ): Promise<Response> {
    const used = this.token;
    const ask = () =>
      this.fetcher(this.base + path, {
        ...init,
        headers: { Authorization: `Bearer ${this.token}`, ...init.headers },
      });
    const answer = await ask();
    if (answer.status !== 401 || this.renew === undefined) return answer;
    if (this.token === used) {
      // Several requests may hear of it at once: they wait for the one new token.
      this.renewing ??= this.renew().finally(() => {
        this.renewing = null;
      });
      this.token = await this.renewing;
    }
    return ask();
  }

  /** The option each project is open on, from the moment its state is read. Every later request
   * of the page names it: the current option may be moved from another tab, or by keeping an
   * agent's option, and an edit must never land on an option it was not made on (B0.7). */
  private readonly options = new Map<string, string>();

  private on(project: string): { option?: string } {
    const option = this.options.get(project);
    return option === undefined ? {} : { option };
  }

  me(): Promise<Me> {
    return this.call("GET", "/me");
  }

  /** The screen modules the operator switched off for this account (B0.6 module J, R29). */
  async switches(): Promise<string[]> {
    return (await this.call<{ off: string[] }>("GET", "/switches")).off;
  }

  async projects(): Promise<ProjectRecord[]> {
    return (await this.call<{ projects: ProjectRecord[] }>("GET", "/projects")).projects;
  }

  /** A new project, made with its units in one step (B0.26). */
  async createProject(name: string, units: ShownLength): Promise<ProjectRecord> {
    return (await this.call<{ project: ProjectRecord }>("POST", "/projects", { name, units }))
      .project;
  }

  /** The name under which the project stands in the lists. */
  async renameProject(id: string, name: string): Promise<ProjectRecord> {
    return (await this.call<{ project: ProjectRecord }>("PATCH", `/projects/${id}`, { name }))
      .project;
  }

  /** The project's record, asked for when it is opened: its current option is read afresh. */
  async project(id: string): Promise<ProjectRecord> {
    this.options.delete(id);
    return (await this.call<{ project: ProjectRecord }>("GET", `/projects/${id}`)).project;
  }

  handshake(project: string, engine: string): Promise<unknown> {
    return this.call("POST", `/projects/${project}/handshake`, { engine });
  }

  async state(project: string): Promise<ServerText> {
    const { option } = this.on(project);
    const query = option === undefined ? "" : `&option=${option}`;
    const path = `/projects/${project}/state?text=true${query}`;
    const state = await this.call<ServerText>("GET", path);
    this.options.set(project, state.option);
    return state;
  }

  command(
    project: string,
    command: RawCommand,
    client: string,
    base?: Base,
  ): Promise<ServerChange> {
    return this.call("POST", `/projects/${project}/commands`, {
      command,
      client,
      ...(base === undefined ? {} : { base }),
      ...this.on(project),
    });
  }

  undo(project: string, step: StepTarget): Promise<ServerChange> {
    return this.call("POST", `/projects/${project}/undo`, { ...step, ...this.on(project) });
  }

  redo(project: string, step: StepTarget): Promise<ServerChange> {
    return this.call("POST", `/projects/${project}/redo`, { ...step, ...this.on(project) });
  }

  async history(project: string, after: number): Promise<Entry[]> {
    return (await this.stored(project, after)).entries;
  }

  /** The open option's stored register rows (B0.11 D2). */
  elements(project: string, needsInput = false): Promise<ElementsPage> {
    return this.call(
      "GET",
      `/projects/${project}/elements?${new URLSearchParams({
        ...(needsInput ? { needs_input: "true" } : {}),
        ...this.on(project),
      }).toString()}`,
    );
  }

  /** Lines as one `object.set_properties`, through the register's route (B0.11 D2). */
  editElements(project: string, lines: ElementLine[]): Promise<ServerChange> {
    return this.call("PATCH", `/projects/${project}/elements`, { lines, ...this.on(project) });
  }

  stored(project: string, after: number): Promise<HistoryPage> {
    const query = new URLSearchParams({ after: String(after), ...this.on(project) });
    return this.call("GET", `/projects/${project}/history?${query.toString()}`);
  }

  /** The account's rule sheet library (B0.6 module F). */
  async ruleSheets(): Promise<LibrarySheet[]> {
    return (await this.call<{ sheets: LibrarySheet[] }>("GET", "/rule-sheets")).sheets;
  }

  /** Stores a sheet in the library, checked by the core; the same content again is the same
   * version. */
  storeRuleSheet(sheet: unknown): Promise<{ id: string; version: number; sheet_version: string }> {
    return this.call("POST", "/rule-sheets", { sheet });
  }

  /** One version of a library sheet, whole. */
  ruleSheetVersion(sheet: string, version: number): Promise<{ sheet: unknown }> {
    return this.call("GET", `/rule-sheets/${sheet}/versions/${String(version)}`);
  }

  /** Attaches a library sheet's version to the project, or updates to it; a change. */
  attachRuleSheet(
    project: string,
    body: { sheet: string; version: number; update?: boolean; authority?: string },
  ): Promise<ServerChange> {
    return this.call("POST", `/projects/${project}/rule-sheet`, { ...body, ...this.on(project) });
  }

  /** What governs the project, and what a person may choose (B0.20). */
  governing(project: string): Promise<Governing> {
    return this.call("GET", `/projects/${project}/governing`);
  }

  /** Records the person's choice of authority and use, or their approval of a version. */
  govern(project: string, choice: GoverningChoice): Promise<ServerChange> {
    return this.call("POST", `/projects/${project}/governing`, choice);
  }

  /** The bye-law database: the states held, their authorities and sheets (B0.20). */
  async byeLaws(): Promise<ByeLawState[]> {
    return (await this.call<{ states: ByeLawState[] }>("GET", "/bye-laws")).states;
  }

  byeLaw(sheet: string): Promise<ByeLawSheet> {
    return this.call("GET", `/bye-laws/${encodeURIComponent(sheet)}`);
  }

  /** The open questions of the bye-law, and the orders held in English (B0.27). */
  openQuestions(): Promise<{ questions: OpenQuestion[]; orders: OrderNamed[] }> {
    return this.call("GET", "/bye-law-questions");
  }

  order(order: string): Promise<OrderShown> {
    return this.call("GET", `/bye-law-orders/${encodeURIComponent(order)}`);
  }

  /** One page of an order's original, as a picture. */
  orderPage(order: string, page: number): Promise<Blob> {
    return this.file(`/bye-law-orders/${encodeURIComponent(order)}/pages/${String(page)}`);
  }

  /** Hands a file in to the project, and gives its id (B0.26 F36). */
  async upload(project: string, file: File): Promise<string> {
    const path = `/projects/${project}/uploads?name=${encodeURIComponent(file.name)}`;
    return (await this.call<{ upload: { id: string } }>("POST", path, file)).upload.id;
  }

  /** Starts a research job (B0.6 module I). */
  async research(project: string, ask: ResearchAsk): Promise<string> {
    return (
      await this.call<{ job: { id: string } }>("POST", `/projects/${project}/rules/research`, ask)
    ).job.id;
  }

  /** Keeps the name of the one person of the installed application (B1.22 R9); the kept name. */
  async rename(name: string): Promise<string> {
    return (await this.call<{ name: string }>("PUT", "/desktop/person", { name })).name;
  }

  /** Where the person's work stands on this computer, in the installed application (B1.22 R34). */
  async computer(): Promise<ThisComputerInfo> {
    return this.call<ThisComputerInfo>("GET", "/desktop/computer");
  }

  /** One job of the project. */
  async job(project: string, job: string): Promise<JobRecord> {
    return (await this.call<{ job: JobRecord }>("GET", `/projects/${project}/jobs/${job}`)).job;
  }

  /** Starts a feasibility report of the current option (B0.8 module D2); its identity. */
  async startReport(project: string): Promise<string> {
    return (await this.call<{ report: { id: string } }>("POST", `/projects/${project}/reports`))
      .report.id;
  }

  /** The project's reports, newest first. */
  async reports(project: string): Promise<ReportRecord[]> {
    return (await this.call<{ reports: ReportRecord[] }>("GET", `/projects/${project}/reports`))
      .reports;
  }

  /** A report's PDF or spreadsheet. */
  reportFile(project: string, report: string, kind: "pdf" | "xlsx"): Promise<Blob> {
    return this.file(`/projects/${project}/reports/${report}/${kind}`);
  }

  private async file(path: string): Promise<Blob> {
    let answer: Response;
    try {
      answer = await this.send(path);
    } catch {
      throw new ServerError(0, "no_connection", "The server cannot be reached.");
    }
    if (answer.ok) return answer.blob();
    const error = (
      (await answer.json().catch(() => null)) as {
        error?: { code: string; message: string };
      } | null
    )?.error;
    throw new ServerError(
      answer.status,
      error?.code ?? "http_error",
      error?.message ?? "The server could not answer.",
    );
  }

  /** The AI model the server has, and the limits of the agents (B0.7). */
  issues(project: string): Promise<IssueList> {
    return this.call("GET", `/projects/${project}/issues`);
  }

  issue(project: string, issue: string): Promise<IssueDetail> {
    return this.call("GET", `/projects/${project}/issues/${issue}`);
  }

  /** What a person does with an issue: Fix and report, Dismiss with the reason, Open again, and
   * the design as it was before the fault, as a new option that is then the open one. */
  async onIssue(
    project: string,
    issue: string,
    act: "fix" | "dismiss" | "reopen" | "open-earlier",
    body?: { reason: string },
  ): Promise<void> {
    await this.call("POST", `/projects/${project}/issues/${issue}/${act}`, body);
  }

  async repairs(project: string): Promise<Repair[]> {
    return (await this.call<{ repairs: Repair[] }>("GET", `/projects/${project}/repairs`)).repairs;
  }

  async issueCounts(project: string): Promise<IssueCounts> {
    const answer = await this.call<{ counts: IssueCounts }>(
      "GET",
      `/projects/${project}/issues/counts`,
    );
    return answer.counts;
  }

  async onRepair(project: string, repair: string, act: "keep" | "refuse"): Promise<void> {
    await this.call("POST", `/projects/${project}/repairs/${repair}/${act}`);
  }

  async audit(project: string): Promise<void> {
    await this.call("POST", `/projects/${project}/audits`);
  }

  async ready(project: string): Promise<ReadyList> {
    const { option } = this.on(project);
    const query = option === undefined ? "" : `?option=${option}`;
    return this.call("GET", `/projects/${project}/ready${query}`);
  }

  /** Reports a panel that stopped working: its module and its code, never what it held. */
  async reportFault(project: string, module: string, code: string): Promise<number> {
    const answer = await this.call<{ issue: Issue }>("POST", `/projects/${project}/faults`, {
      module,
      code,
    });
    return answer.issue.number;
  }

  /** The agent run that made a change, or null when nothing is kept of it. */
  async runOf(project: string, sequence: number): Promise<string | null> {
    const { option } = this.on(project);
    const query = option === undefined ? "" : `?option=${option}`;
    const made = await this.call<{ agent: { run: string } | null }>(
      "GET",
      `/projects/${project}/trace/${String(sequence)}${query}`,
    );
    return made.agent?.run ?? null;
  }

  auditSwitch(): Promise<AuditSwitch> {
    return this.call("GET", "/audit/switch");
  }

  setAuditSwitch(on: boolean): Promise<AuditSwitch> {
    return this.call("PUT", "/audit/switch", { on });
  }

  aiModel(): Promise<ModelInfo> {
    return this.call("GET", "/ai-model");
  }

  agentTeam(project: string): Promise<AgentTeam> {
    return this.call("GET", `/projects/${project}/agents`);
  }

  /** Every agent and every tool (B0.29 R10). */
  async agentPermissions(project: string): Promise<PermissionTable> {
    const path = `/projects/${project}/agents?table=true`;
    const { table, faults } = await this.call<{
      table: Omit<PermissionTable, "faults">;
      faults: AgentTeam["faults"];
    }>("GET", path);
    return { ...table, faults };
  }

  /** The tool servers of a project (B0.29 R11). Every change answers with all of them anew. */
  toolServers(project: string): Promise<ToolServers> {
    return this.call("GET", `/projects/${project}/tool-servers`);
  }

  /** Adds a server; it is asked for its tools first. */
  addToolServer(project: string, server: NewToolServer): Promise<ToolServers> {
    return this.call("POST", `/projects/${project}/tool-servers`, server);
  }

  lookToolServer(project: string, server: string): Promise<ToolServers> {
    return this.call("POST", `/projects/${project}/tool-servers/${server}/look`);
  }

  removeToolServer(project: string, server: string): Promise<ToolServers> {
    return this.call("DELETE", `/projects/${project}/tool-servers/${server}`);
  }

  /** What a person allows of the tool they saw. */
  allowServerTool(
    project: string,
    server: string,
    tool: Pick<ServerTool, "name" | "fingerprint">,
    fields: string[],
    agents: string[],
  ): Promise<ToolServers> {
    const path = `/projects/${project}/tool-servers/${server}/tools/${encodeURIComponent(tool.name)}`;
    return this.call("PUT", path, { fingerprint: tool.fingerprint, fields, agents });
  }

  /** What the AI of a project may do and keeps, and what it sent last. */
  aiPrivacy(project: string): Promise<AiPrivacy> {
    return this.call("GET", `/projects/${project}/ai-privacy`);
  }

  /** `confirm`: also when a shorter time deletes talks at once. */
  setAiPrivacy(
    project: string,
    change: { off?: boolean; keep_days?: number; confirm?: boolean },
  ): Promise<AiPrivacy> {
    return this.call("PUT", `/projects/${project}/ai-privacy`, change);
  }

  /** One request, exactly as it was sent. */
  async aiSent(project: string, sent: string): Promise<string> {
    return (
      await this.call<{ text: string }>("GET", `/projects/${project}/ai-privacy/sent/${sent}`)
    ).text;
  }

  /** The talks, newest first; `before`: those older than this one. */
  talks(project: string, before?: string): Promise<{ talks: Talk[]; more: boolean }> {
    const from = before === undefined ? "" : `?before=${before}`;
    return this.call("GET", `/projects/${project}/talks${from}`);
  }

  /** One talk, or all of them, as a text that can be read. */
  talkFile(project: string, talk?: string): Promise<Blob> {
    return this.file(`/projects/${project}/talks/file${talk === undefined ? "" : `?talk=${talk}`}`);
  }

  /** Deletes the words of one talk, or of all that are over; how many. */
  async forgetTalks(project: string, talk?: string): Promise<number> {
    const one = talk === undefined ? "" : `/${talk}`;
    return (await this.call<{ deleted: number }>("DELETE", `/projects/${project}/talks${one}`))
      .deleted;
  }

  aiLog(
    project: string,
    wanted: AiLogWanted,
    after?: string,
  ): Promise<{ lines: AiLogLine[]; more: string | null; agents: string[] }> {
    return this.call("GET", `/projects/${project}/ai-log?${logQuery(wanted, after)}`);
  }

  aiLogFile(project: string, wanted: AiLogWanted): Promise<Blob> {
    return this.file(`/projects/${project}/ai-log/file?${logQuery(wanted)}`);
  }

  /** Adds an agent, or writes a new version of `agent`. */
  async writeAgent(project: string, agent: string | null, body: AgentChange): Promise<AgentRecord> {
    const { name, purpose, method, tools, enabled, base } = body;
    const plain = method.trim() === "" ? {} : { method };
    const sent = { name, purpose, tools, enabled, ...plain, ...(agent === null ? {} : { base }) };
    return (
      await this.call<{ agent: AgentRecord }>(
        agent === null ? "POST" : "PUT",
        `/projects/${project}/agents${agent === null ? "" : `/${agent}`}`,
        sent,
      )
    ).agent;
  }

  agentSpace(project: string, agent: string): Promise<AgentSpace> {
    return this.call("GET", `/projects/${project}/agents/${agent}/workspace`);
  }

  /** A new version, written from the version `base`; refused when that is not the newest. */
  async saveAgent(
    project: string,
    agent: string,
    base: number,
    content: Partial<AgentContent & AgentThinks>,
    enabled: boolean,
  ): Promise<void> {
    const path = `/projects/${project}/agents/${agent}/workspace`;
    await this.call("PUT", path, { ...content, base, enabled });
  }

  /** An earlier version again, as a new one. */
  async agentBack(project: string, agent: string, base: number, version: number): Promise<void> {
    const path = `/projects/${project}/agents/${agent}/workspace/back`;
    await this.call("POST", path, { base, version });
  }

  /** A run with the agent as it is being written: on an option of its own, and not saved. */
  async tryAgent(
    project: string,
    agent: string,
    base: number,
    content: Partial<AgentContent>,
    request: string,
  ): Promise<AgentRun> {
    const path = `/projects/${project}/agents/${agent}/workspace/try`;
    return (await this.call<{ run: AgentRun }>("POST", path, { ...content, base, request })).run;
  }

  async agentLog(project: string, agent: string): Promise<AgentCall[]> {
    return (
      await this.call<{ log: AgentCall[] }>("GET", `/projects/${project}/agents/${agent}/log`)
    ).log;
  }

  async agentRuns(project: string): Promise<AgentRun[]> {
    return (await this.call<{ runs: AgentRun[] }>("GET", `/projects/${project}/agent-runs`)).runs;
  }

  /** The same list, which is read also while Arcazar AI is switched off (B0.24 R40). */
  agentWork(project: string): Promise<AgentWork> {
    return this.call("GET", `/projects/${project}/agent-work`);
  }

  aiSettings(): Promise<AiSettingsAnswer> {
    return this.call("GET", "/ai/settings");
  }

  /** What is not named stays as it is on the server. */
  chooseAi(choice: Partial<AiChoice>): Promise<AiSettingsAnswer> {
    return this.call("PUT", "/ai/settings", choice);
  }

  /** The person confirms what a key may cost: no paid call is made without it. */
  confirmCaps(caps: AiCaps): Promise<AiSettingsAnswer> {
    return this.call("PUT", "/ai/caps", caps);
  }

  /** Ends the work of all agents in every project. */
  async stopAllAgents(): Promise<number> {
    return (await this.call<{ stopped: number }>("POST", "/ai/stop")).stopped;
  }

  aiUsage(month?: string): Promise<AiUsage> {
    return this.call("GET", `/ai/usage${month === undefined ? "" : `?month=${month}`}`);
  }

  async putAiKey(provider: string, key: string): Promise<AiKey> {
    return (await this.call<{ key: AiKey }>("PUT", `/ai/keys/${provider}`, { key })).key;
  }

  /** Asks the provider whether it accepts the key; it costs nothing. */
  async testAiKey(provider: string): Promise<AiKey> {
    return (await this.call<{ key: AiKey }>("POST", `/ai/keys/${provider}/test`)).key;
  }

  async removeAiKey(provider: string): Promise<void> {
    await this.call("DELETE", `/ai/keys/${provider}`);
  }

  async answerInvitation(answered: boolean): Promise<void> {
    await this.call("PUT", "/ai/invitation", { answered });
  }

  async agentRun(project: string, run: string): Promise<AgentRun> {
    return (await this.call<{ run: AgentRun }>("GET", `/projects/${project}/agent-runs/${run}`))
      .run;
  }

  async startAgents(project: string, request: string, tasks: AgentTaskAsk[]): Promise<AgentRun> {
    return (
      await this.call<{ run: AgentRun }>("POST", `/projects/${project}/agent-runs`, {
        request,
        tasks,
      })
    ).run;
  }

  async endAgents(
    project: string,
    run: string,
    how: "stop" | "discard",
    confirm = false,
  ): Promise<AgentRun> {
    const path = `/projects/${project}/agent-runs/${run}/${how}`;
    const body = confirm ? { confirm } : undefined;
    return (await this.call<{ run: AgentRun }>("POST", path, body)).run;
  }

  /** Makes a task's option the project's current one. */
  async keepOption(project: string, run: string, task: number, confirm: boolean): Promise<void> {
    await this.call("POST", `/projects/${project}/agent-runs/${run}/keep`, { task, confirm });
  }

  /** Makes the option from before a Keep the current one again. */
  async takeKeepBack(project: string, run: string): Promise<void> {
    await this.call("POST", `/projects/${project}/agent-runs/${run}/back`);
  }

  async connectAssistant(project: string, label: string): Promise<Connected> {
    const { path, ...made } = await this.call<Omit<Connected, "address"> & { path: string }>(
      "POST",
      `/projects/${project}/agent-connections`,
      { label },
    );
    return { ...made, address: new URL(path, location.href).href };
  }

  agentPicture(project: string, run: string, task: number): Promise<Picture> {
    return this.call("GET", `/projects/${project}/agent-runs/${run}/tasks/${String(task)}/picture`);
  }

  /** What the core says of a task's option, to be drawn as a ghost (B0.27 R17). */
  agentShapes(project: string, run: string, task: number): Promise<ProposalShapes> {
    return this.call("GET", `/projects/${project}/agent-runs/${run}/tasks/${String(task)}/shapes`);
  }

  /** A research job's report. */
  researchReport(project: string, job: string): Promise<ResearchReport> {
    return this.call("GET", `/projects/${project}/jobs/${job}/result`);
  }

  private async call<T>(method: string, path: string, body?: unknown): Promise<T> {
    let answer: Response;
    try {
      answer = await this.send(path, {
        method,
        headers:
          body === undefined || body instanceof File ? {} : { "Content-Type": "application/json" },
        body: body === undefined ? undefined : body instanceof File ? body : JSON.stringify(body),
      });
    } catch {
      throw new ServerError(0, "no_connection", "The server cannot be reached.");
    }
    const text = await answer.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
    if (!answer.ok) {
      const error = (
        parsed as {
          error?: { code: string; message: string; module?: string; details?: unknown };
        } | null
      )?.error;
      throw new ServerError(
        answer.status,
        error?.code ?? "http_error",
        error?.message ?? "The server could not answer.",
        error?.module,
        error?.details,
      );
    }
    return parsed as T;
  }
}
