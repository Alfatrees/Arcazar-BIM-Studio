/**
 * The worker's side of the protocol: holds at most one open project option and passes each
 * request to the core. Kept apart from the worker's entry so unit tests run it in Node, which
 * has no Web Worker.
 */
import type { Core, CoreProject } from "../../core.js";
import type { Held, WorkerAnswer, WorkerRequest } from "./protocol.js";

const ok = (value: unknown): WorkerAnswer => ({ text: JSON.stringify({ ok: value }) });

const nothingOpen: WorkerAnswer = {
  text: JSON.stringify({
    error: { code: "InvalidArgument", message: "No project is open in the worker." },
  }),
};

/** The answer to a request whose work threw. The core throws words when it refuses; anything
 * else means that it stopped, and its open project answers no more (B0.26 F37). */
export function thrown(error: unknown): WorkerAnswer | { stopped: string } {
  const message = `The core could not run: ${String(error)}`;
  return typeof error === "string"
    ? { text: JSON.stringify({ error: { code: "InvalidArgument", message } }) }
    : { stopped: message };
}

/** A handler of requests for one worker, over a loaded core. */
export function createHandler(core: Core): (request: WorkerRequest) => WorkerAnswer {
  let open: CoreProject | null = null;
  let held: Held | null = null;
  const close = () => {
    const old = open;
    open = null;
    held = null;
    try {
      old?.free();
    } catch {
      // The core stopped on it and cannot free it either: it is let go, so the next one opens.
    }
  };
  return (r) => {
    switch (r.op) {
      case "open": {
        close();
        try {
          open = core.openProject(r.request);
        } catch (error) {
          return { text: String(error) };
        }
        const { project, option } = JSON.parse(r.request) as Held;
        held = { project, option };
        return { text: open.opened() };
      }
      case "close":
        close();
        return ok(null);
      case "describe":
        return ok(held);
      case "call":
        return { text: core[r.fn](r.request) };
      case "readDxf":
        return { text: core.readDxf(r.bytes, r.request) };
      case "readDxfText":
        return { text: core.readDxfText(r.text, r.request) };
      case "readTable":
        return { text: core.readTable(r.bytes, r.request) };
      case "writeTable":
        return { bytes: core.writeTable(r.request) };
    }
    if (open === null) return nothingOpen;
    switch (r.op) {
      case "apply":
        return { text: open.apply(r.request) };
      case "undo":
        return { text: open.undo(r.request) };
      case "redo":
        return { text: open.redo(r.request) };
      case "query":
        return { text: open.query(r.request) };
      case "stateHash":
        return ok(open.stateHash());
      case "saveState":
        return { text: open.saveState() };
      case "display": {
        const data = open.display();
        const display = {
          positions: data.positions(),
          indices: data.indices(),
          lines: data.lines(),
          index: data.index(),
        };
        data.free();
        return { display };
      }
    }
  };
}
