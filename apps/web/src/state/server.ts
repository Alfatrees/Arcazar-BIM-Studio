/**
 * The server, as the browser calls it (B0.4 routes, `/api/v1`). Every call carries the session's
 * token. A refusal arrives as a `ServerError` with the server's own code and plain message; a
 * request that never reached the server is a `ServerError` with status 0.
 */
import type { Entry, RawCommand } from "./generated/core-api.js";

/** A failed call: `status` 0 means no connection; otherwise the server's status and words. */
export class ServerError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ServerError";
  }

  /** The server understood the request and will not carry it out. Sending it again is useless. */
  get refused(): boolean {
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

/** The server's answer to a command, undo or redo: the entry it stored and the hash after it. */
export interface ServerChange {
  sequence: number;
  option: string;
  entry: Entry;
  state_hash: string;
}

/** What the state link needs of the server for one project. */
export interface ProjectServer {
  state(project: string): Promise<ServerState>;
  command(project: string, command: RawCommand): Promise<ServerChange>;
  undo(project: string): Promise<ServerChange>;
  redo(project: string): Promise<ServerChange>;
  /** Entries after `after`, in order. */
  history(project: string, after: number): Promise<Entry[]>;
}

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

/** The server's routes for a signed-in person. */
export class ServerClient implements ProjectServer {
  constructor(
    private readonly token: string,
    private readonly fetcher: Fetcher = (u, i) => fetch(u, i),
    private readonly base = "/api/v1",
  ) {}

  me(): Promise<Me> {
    return this.call("GET", "/me");
  }

  async projects(): Promise<ProjectRecord[]> {
    return (await this.call<{ projects: ProjectRecord[] }>("GET", "/projects")).projects;
  }

  async createProject(name: string): Promise<ProjectRecord> {
    return (await this.call<{ project: ProjectRecord }>("POST", "/projects", { name })).project;
  }

  async project(id: string): Promise<ProjectRecord> {
    return (await this.call<{ project: ProjectRecord }>("GET", `/projects/${id}`)).project;
  }

  state(project: string): Promise<ServerState> {
    return this.call("GET", `/projects/${project}/state`);
  }

  command(project: string, command: RawCommand): Promise<ServerChange> {
    return this.call("POST", `/projects/${project}/commands`, { command });
  }

  undo(project: string): Promise<ServerChange> {
    return this.call("POST", `/projects/${project}/undo`, {});
  }

  redo(project: string): Promise<ServerChange> {
    return this.call("POST", `/projects/${project}/redo`, {});
  }

  async history(project: string, after: number): Promise<Entry[]> {
    const path = `/projects/${project}/history?after=${String(after)}`;
    return (await this.call<{ entries: Entry[] }>("GET", path)).entries;
  }

  private async call<T>(method: string, path: string, body?: unknown): Promise<T> {
    let answer: Response;
    try {
      answer = await this.fetcher(this.base + path, {
        method,
        headers: {
          Authorization: `Bearer ${this.token}`,
          ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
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
      const error = (parsed as { error?: { code: string; message: string } } | null)?.error;
      throw new ServerError(
        answer.status,
        error?.code ?? "http_error",
        error?.message ?? "The server could not answer.",
      );
    }
    return parsed as T;
  }
}
