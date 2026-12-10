/**
 * The core's Web Worker (B0.5 T10, R13): loads the WebAssembly core off the main thread and
 * answers the page's requests in the order they arrive. Requests sent while the core loads wait
 * for it.
 */
import { loadCore } from "../../core.js";
import { createHandler } from "./handler.js";
import type { WorkerAnswer, WorkerMessage, WorkerReply } from "./protocol.js";

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<WorkerMessage>) => void) | null;
  postMessage: (message: WorkerReply, transfer: Transferable[]) => void;
};

const ready = loadCore().then(createHandler);

scope.onmessage = (event) => {
  const { id, ...request } = event.data;
  void ready
    .then((handle) => handle(request))
    .catch((error: unknown): WorkerAnswer => ({
      text: JSON.stringify({
        error: { code: "InvalidArgument", message: `The core could not run: ${String(error)}` },
      }),
    }))
    .then((answer) => {
      const transfer =
        "display" in answer
          ? [
              answer.display.positions.buffer,
              answer.display.indices.buffer,
              answer.display.lines.buffer,
            ]
          : [];
      scope.postMessage({ id, ...answer }, transfer);
    });
};
