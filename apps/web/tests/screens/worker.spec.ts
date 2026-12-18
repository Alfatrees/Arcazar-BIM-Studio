/**
 * B0.5 check V11 (R13): the 500-command script of B0.3 is replayed through the core's worker
 * while a long-task observer watches the main thread. No task may run over 50 ms. The final state
 * hash must be the one the command-line core gave for the same script.
 */
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const scriptFile = new URL("../../../../tests/model/script-500.json", import.meta.url);
/** From `core-cli run-script` at f568818 (B0.5 log, section 7). */
const SCRIPT_HASH = "5cfcfd0dbfb007e1c3260d58acf1391da2f22294b4d40abd6b391fca73c813c2";

interface Replay {
  hash: string;
  steps: number;
  longTasks: number[];
  ms: number;
}

test("V11: the 500-command script runs in the worker with no long task on the main thread", async ({
  page,
}) => {
  const script = await readFile(scriptFile, "utf8");
  await page.goto("/worker-check.html");
  await page.waitForFunction(() => "replayScript" in window);
  const result = await page.evaluate(async (text) => {
    const longTasks: number[] = [];
    const observer = new PerformanceObserver((list) => {
      for (const task of list.getEntries()) longTasks.push(task.duration);
    });
    observer.observe({ type: "longtask" });
    const start = performance.now();
    const answer = await (
      window as unknown as {
        replayScript: (t: string) => Promise<{ hash: string; steps: number }>;
      }
    ).replayScript(text);
    const ms = performance.now() - start;
    // Long tasks are reported after they end: give the last one time to arrive.
    await new Promise((r) => setTimeout(r, 200));
    observer.disconnect();
    return { ...answer, longTasks, ms };
  }, script);
  const replay: Replay = result;
  console.log(
    `V11: ${String(replay.steps)} steps in ${replay.ms.toFixed(0)} ms through the worker; ` +
      `long tasks on the main thread: ${JSON.stringify(replay.longTasks.map(Math.round))}; ` +
      `hash ${replay.hash}`,
  );
  expect(replay.steps).toBe(500);
  expect(replay.hash).toBe(SCRIPT_HASH);
  expect(replay.longTasks.filter((d) => d > 50)).toEqual([]);
});
