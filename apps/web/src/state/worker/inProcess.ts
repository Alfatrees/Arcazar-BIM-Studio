/**
 * A stand-in for the worker that runs the same handler in the same thread, answering after the
 * caller's code has run, as a worker would. For unit tests only: Node has no Web Worker. The page always uses
 * `CoreWorker.start()`.
 */
import type { Core } from "../../core.js";
import type { Port } from "./client.js";
import { createHandler, thrown } from "./handler.js";
import type { WorkerMessage, WorkerReply } from "./protocol.js";

export function inProcessPort(core: Core): Port & { terminated: boolean } {
  const handle = createHandler(core);
  const port = {
    terminated: false,
    onmessage: null as ((event: { data: WorkerReply }) => void) | null,
    postMessage(message: WorkerMessage) {
      const { id, ...request } = message;
      queueMicrotask(() => {
        if (port.terminated) return;
        let answer;
        try {
          answer = handle(request);
        } catch (error) {
          answer = thrown(error);
        }
        port.onmessage?.({ data: { id, ...answer } });
      });
    },
    terminate() {
      port.terminated = true;
    },
  };
  return port;
}
