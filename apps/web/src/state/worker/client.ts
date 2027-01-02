/**
 * The page's side of the worker protocol (B0.5 T10): a typed call for each request, answered by
 * a promise. The main thread never runs the core; it sends JSON and reads JSON back.
 */
import type {
  Answer,
  ApplyAnswer,
  ApplyRequest,
  ErrorAnswer,
  ErrorCode,
  OpenAnswer,
  OpenRequest,
  QueryName,
  StepRequest,
  TableAnswer,
  TableRequest,
  WriteTableRequest,
} from "../generated/core-api.js";
import type {
  DisplayPayload,
  FreeFunction,
  Held,
  WorkerAnswer,
  WorkerMessage,
  WorkerReply,
  WorkerRequest,
} from "./protocol.js";

/** The core refused a request: its error code, the message it gave and, when there are any,
 * the numbers behind the message in metres, for a screen to write in the project's units
 * (B0.18, D-127 item 2). */
export class CoreRefusal extends Error {
  constructor(
    readonly code: ErrorCode | "WorkerClosed",
    message: string,
    readonly detail?: ErrorAnswer["detail"],
    /** The module's own code, such as `core.rules.no_sheet` (B0.6 module J). */
    readonly module?: string,
  ) {
    super(message);
    this.name = "CoreRefusal";
  }
}

/** The core stopped on a request. A screen shows its words as those of a refusal; the state link
 * opens what the core held again. */
export class CoreStopped extends CoreRefusal {
  constructor(message: string) {
    super("InvalidArgument", message);
    this.name = "CoreStopped";
  }
}

/** A worker, or a stand-in for one in unit tests. */
export interface Port {
  postMessage(message: WorkerMessage, transfer: Transferable[]): void;
  onmessage: ((event: { data: WorkerReply }) => void) | null;
  terminate(): void;
}

interface Waiting {
  resolve: (answer: WorkerAnswer) => void;
  reject: (error: Error) => void;
}

/** The core in its worker. */
export class CoreWorker {
  private next = 1;
  private readonly waiting = new Map<number, Waiting>();
  private closed = false;

  constructor(private readonly port: Port) {
    port.onmessage = ({ data }) => {
      const { id, ...answer } = data;
      const waiting = this.waiting.get(id);
      this.waiting.delete(id);
      if ("stopped" in answer) waiting?.reject(new CoreStopped(answer.stopped));
      else waiting?.resolve(answer);
    };
  }

  /** Starts a new worker with its own copy of the core. */
  static start(): CoreWorker {
    const worker = new Worker(new URL("./core.worker.ts", import.meta.url), {
      type: "module",
      name: "core",
    });
    return new CoreWorker(worker as unknown as Port);
  }

  /** Opens a project option, replacing whatever the worker held. */
  open(request: OpenRequest): Promise<OpenAnswer> {
    return this.json({ op: "open", request: JSON.stringify(request) });
  }

  /** The same from the server's own text of the model, which is not read on the way. */
  openText(project: string, option: string, model: string): Promise<OpenAnswer> {
    const named = JSON.stringify({ project, option });
    return this.json({ op: "open", request: `${named.slice(0, -1)},${model.slice(1)}` });
  }

  apply(request: ApplyRequest): Promise<ApplyAnswer> {
    return this.json({ op: "apply", request: JSON.stringify(request) });
  }

  undo(request: StepRequest): Promise<ApplyAnswer> {
    return this.json({ op: "undo", request: JSON.stringify(request) });
  }

  redo(request: StepRequest): Promise<ApplyAnswer> {
    return this.json({ op: "redo", request: JSON.stringify(request) });
  }

  /** A named question; `T` is the shape the question answers with. */
  query<T>(name: QueryName, args?: unknown): Promise<T> {
    return this.json({ op: "query", request: JSON.stringify({ name, args }) });
  }

  stateHash(): Promise<string> {
    return this.json({ op: "stateHash" });
  }

  /** A saved state, opaque to the page. */
  saveState(): Promise<unknown> {
    return this.json({ op: "saveState" });
  }

  /** Which project and option the worker holds, if any. */
  describe(): Promise<Held | null> {
    return this.json({ op: "describe" });
  }

  /** Closes the open model in the worker. */
  close(): Promise<null> {
    return this.json({ op: "close" });
  }

  async display(): Promise<DisplayPayload> {
    const answer = await this.send({ op: "display" });
    if ("display" in answer) return answer.display;
    if ("bytes" in answer) throw new Error("The worker answered with a file.");
    return read(answer.text) as DisplayPayload;
  }

  /** A free function of the core; `T` is the shape it answers with. */
  call<T>(fn: FreeFunction, request: unknown): Promise<T> {
    return this.json({ op: "call", fn, request: JSON.stringify(request) });
  }

  /** The closed outlines of a DXF drawing, from its bytes. */
  readDxf<T>(bytes: Uint8Array, request: unknown): Promise<T> {
    return this.json({ op: "readDxf", bytes, request: JSON.stringify(request) });
  }

  /** The closed outlines of a DXF drawing, from its text. */
  readDxfText<T>(text: string, request: unknown): Promise<T> {
    return this.json({ op: "readDxfText", text, request: JSON.stringify(request) });
  }

  /** The cells of a CSV or XLSX file, or of pasted text. The bytes stay the caller's: another
   * sheet is read from them again. */
  readTable(bytes: Uint8Array, request: TableRequest): Promise<TableAnswer> {
    return this.json({ op: "readTable", bytes, request: JSON.stringify(request) });
  }

  /** The bytes of a file of the programme. */
  async writeTable(request: WriteTableRequest): Promise<Uint8Array> {
    const answer = await this.send({ op: "writeTable", request: JSON.stringify(request) });
    if ("bytes" in answer) return answer.bytes;
    if ("display" in answer) throw new Error("The worker answered with display data.");
    return read(answer.text) as Uint8Array;
  }

  /** Stops the worker. Everything it held is gone; requests still waiting are refused. */
  terminate(): void {
    if (this.closed) return;
    this.closed = true;
    this.port.terminate();
    for (const waiting of this.waiting.values()) {
      waiting.reject(new CoreRefusal("WorkerClosed", "The project was closed."));
    }
    this.waiting.clear();
  }

  private async json<T>(request: WorkerRequest): Promise<T> {
    const answer = await this.send(request);
    if (!("text" in answer)) throw new Error("The worker did not answer in text.");
    return read(answer.text) as T;
  }

  private send(request: WorkerRequest): Promise<WorkerAnswer> {
    if (this.closed) {
      return Promise.reject(new CoreRefusal("WorkerClosed", "The project was closed."));
    }
    const id = this.next++;
    return new Promise((resolve, reject) => {
      this.waiting.set(id, { resolve, reject });
      const transfer = request.op === "readDxf" ? [request.bytes.buffer as ArrayBuffer] : [];
      this.port.postMessage({ ...request, id }, transfer);
    });
  }
}

function read(text: string): unknown {
  const answer = JSON.parse(text) as Answer<unknown>;
  if ("error" in answer)
    throw new CoreRefusal(
      answer.error.code,
      answer.error.message,
      answer.error.detail,
      answer.error.module,
    );
  return answer.ok;
}
