/**
 * The worker check page (B0.5 check V11): replays a command script through a new core worker,
 * one step at a time as the workspace would send them, and answers with the final state hash.
 * The main thread only sends JSON and waits; the core runs in the worker.
 */
import type { ScriptRequest } from "./state/generated/core-api.js";
import { CoreWorker } from "./state/worker/client.js";

/** The project and option `runScript` uses, so the hash can be compared with the core's own. */
const PROJECT = "0193d000000070008000000000000001";
const OPTION = "0193d000000070008000000000000002";

async function replayScript(text: string): Promise<{ hash: string; steps: number }> {
  const script = JSON.parse(text) as ScriptRequest;
  const worker = CoreWorker.start();
  try {
    await worker.open({ project: PROJECT, option: OPTION });
    for (const [i, step] of script.steps.entries()) {
      const at = { author: script.author, time: script.time_start + script.time_step * i };
      if (step.op === "apply") await worker.apply({ ...at, command: step.command });
      else if (step.op === "undo") await worker.undo(at);
      else await worker.redo(at);
    }
    return { hash: await worker.stateHash(), steps: script.steps.length };
  } finally {
    worker.terminate();
  }
}

(window as unknown as { replayScript: typeof replayScript }).replayScript = replayScript;
