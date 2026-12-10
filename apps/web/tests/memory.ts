/**
 * Memory for the large-model test (B0.5 check V19), as Chromium itself accounts for it.
 *
 * A memory dump is asked of the browser through the DevTools protocol (its "memory-infra"
 * tracing). Each process reports its private memory footprint: the memory it alone holds, the
 * figure Chromium's task manager shows. The page's process holds the page, the core's worker and
 * the core's WebAssembly memory; the graphics process holds what the graphics card is given (in
 * the pipeline, which has no graphics card, the card is drawn in software in that process).
 * Chromium only.
 */
import type { Page } from "@playwright/test";

export interface Footprint {
  /** Every page process, bytes. */
  renderer: number;
  /** The graphics process, bytes. */
  gpu: number;
  /** The two together, bytes. */
  total: number;
  /** The page's own JavaScript heap (main thread), bytes: part of `renderer`. */
  jsHeap: number;
  /** Bytes of drawing data the 3D view and the plan gave the graphics library. */
  drawing3d: number;
  drawingPlan: number;
}

interface TraceEvent {
  name: string;
  ph: string;
  pid: number;
  args?: {
    name?: string;
    dumps?: { process_totals?: { private_footprint_bytes?: string } };
  };
}

/** Takes a memory dump and reads each process's footprint. */
export async function memoryFootprint(page: Page): Promise<Footprint> {
  const browser = page.context().browser();
  if (browser === null) throw new Error("no browser");
  const cdp = await browser.newBrowserCDPSession();
  const complete = new Promise<{ stream?: string }>((resolve) => {
    cdp.once("Tracing.tracingComplete", resolve);
  });
  await cdp.send("Tracing.start", {
    traceConfig: {
      includedCategories: ["disabled-by-default-memory-infra"],
      excludedCategories: ["*"],
    },
    transferMode: "ReturnAsStream",
  });
  const dump = await cdp.send("Tracing.requestMemoryDump", { levelOfDetail: "background" });
  if (!dump.success) throw new Error("Chromium refused the memory dump");
  await cdp.send("Tracing.end");
  const { stream } = await complete;
  if (stream === undefined) throw new Error("no trace stream");
  let text = "";
  for (;;) {
    const part = await cdp.send("IO.read", { handle: stream });
    text += part.base64Encoded === true ? Buffer.from(part.data, "base64").toString() : part.data;
    if (part.eof) break;
  }
  await cdp.send("IO.close", { handle: stream });
  await cdp.detach();
  const parsed = JSON.parse(text) as TraceEvent[] | { traceEvents: TraceEvent[] };
  const events = Array.isArray(parsed) ? parsed : parsed.traceEvents;

  const kinds = new Map<number, string>();
  for (const e of events) {
    if (e.ph === "M" && e.name === "process_name") kinds.set(e.pid, e.args?.name ?? "");
  }
  const footprint = new Map<number, number>();
  for (const e of events) {
    const bytes = e.args?.dumps?.process_totals?.private_footprint_bytes;
    if (e.ph === "v" && bytes !== undefined) footprint.set(e.pid, parseInt(bytes, 16));
  }
  let renderer = 0;
  let gpu = 0;
  for (const [pid, bytes] of footprint) {
    const kind = kinds.get(pid) ?? "";
    if (kind === "Renderer") renderer += bytes;
    else if (kind === "GPU Process") gpu += bytes;
  }
  if (renderer === 0 || gpu === 0) {
    throw new Error(`no footprint for the page or graphics process: ${JSON.stringify([...kinds])}`);
  }

  const session = await page.context().newCDPSession(page);
  await session.send("Performance.enable");
  const { metrics } = await session.send("Performance.getMetrics");
  await session.detach();
  const jsHeap = metrics.find((m) => m.name === "JSHeapUsedSize")?.value ?? 0;
  const drawing = await page.evaluate(() => ({
    d3: window.arcazar?.view3d?.drawingBytes() ?? 0,
    plan: window.arcazar?.plan?.drawingBytes() ?? 0,
  }));
  return {
    renderer,
    gpu,
    total: renderer + gpu,
    jsHeap,
    drawing3d: drawing.d3,
    drawingPlan: drawing.plan,
  };
}
