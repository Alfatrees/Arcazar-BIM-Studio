/**
 * B0.18 T7: the units function is loaded once at start-up, before any screen that formats; a
 * failed load is said plainly and can be tried again.
 */
import { expect, test } from "vitest";
import { createUnitsGate, UNITS_FAILED } from "./unitsGate.js";

test("the units are loaded once, however often the gate is started", async () => {
  let calls = 0;
  const gate = createUnitsGate(() => {
    calls += 1;
    return Promise.resolve();
  });
  expect(gate.current()).toBe("loading");
  gate.start();
  gate.start();
  await Promise.resolve();
  await Promise.resolve();
  expect(calls).toBe(1);
  expect(gate.current()).toBe("ready");
});

test("a failed load is reported, and Retry loads again", async () => {
  let calls = 0;
  const gate = createUnitsGate(() => {
    calls += 1;
    return calls === 1 ? Promise.reject(new Error("offline")) : Promise.resolve();
  });
  const seen: string[] = [];
  gate.subscribe(() => seen.push(gate.current()));
  gate.start();
  await new Promise((r) => setTimeout(r, 0));
  expect(gate.current()).toBe("failed");
  expect(UNITS_FAILED).toBe("The units could not be loaded.");
  gate.retry();
  await new Promise((r) => setTimeout(r, 0));
  expect(calls).toBe(2);
  expect(gate.current()).toBe("ready");
  expect(seen).toEqual(["failed", "loading", "ready"]);
});

test("once loaded, neither Retry nor another start loads again (moved from dxf.test.ts)", async () => {
  // T15's `loadedOnce` test: a failed load is tried again, its problem is given, and a load that
  // worked is kept. The DXF form's own loading is gone; start-up loads the units through this gate.
  let calls = 0;
  const gate = createUnitsGate(() => {
    calls += 1;
    return calls === 1 ? Promise.reject(new Error("network down")) : Promise.resolve();
  });
  gate.start();
  await new Promise((r) => setTimeout(r, 0));
  expect(gate.current()).toBe("failed");
  gate.retry();
  await new Promise((r) => setTimeout(r, 0));
  expect(gate.current()).toBe("ready");
  gate.retry();
  gate.start();
  await new Promise((r) => setTimeout(r, 0));
  expect(calls).toBe(2);
  expect(gate.current()).toBe("ready");
});
