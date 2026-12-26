/**
 * B0.5 T22 (D-057): the drawing resolution while a view moves. Expected ratios are worked out
 * by hand beside each case: each step multiplies by 0.75; the floor is half the device's ratio.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  AdaptiveResolution,
  AtNextDrawing,
  afterFrame,
  fullResolution,
  RETRY_FRAMES,
  startMotion,
  STOP_MS,
  stopMotion,
  WINDOW,
  type Resolution,
} from "./resolution.js";

const ON_TIME = 1000 / 60; // one screen frame at 60 Hz
const SLOW = 190; // a frame of the large model drawn in software, measured

function frames(s: Resolution, ms: number, n: number, device: number): Resolution {
  let r = s;
  for (let i = 0; i < n; i++) r = afterFrame(r, ms, device);
  return r;
}

describe("a new ratio waits for the next drawing", () => {
  test("the canvas is not emptied between two drawings", () => {
    let now = 1;
    let emptied = 0;
    const at = new AtNextDrawing({
      getPixelRatio: () => now,
      setPixelRatio: (r) => {
        now = r;
        emptied++;
      },
    });
    at.setPixelRatio(0.75);
    expect(emptied).toBe(0);
    at.apply();
    expect([now, emptied]).toEqual([0.75, 1]);
    at.apply();
    expect(emptied).toBe(1);
  });
});

describe("drawing resolution while a view moves", () => {
  test("slow frames step down by 0.75 to half the device's ratio, and no lower", () => {
    let s = startMotion(fullResolution(2));
    s = frames(s, SLOW, WINDOW, 2);
    expect(s.ratio).toBeCloseTo(1.5, 12); // 2 × 0.75
    s = frames(s, SLOW, WINDOW, 2);
    expect(s.ratio).toBeCloseTo(1.125, 12); // 1.5 × 0.75
    s = frames(s, SLOW, WINDOW, 2);
    expect(s.ratio).toBe(1); // 1.125 × 0.75 = 0.84375, held at the floor 2 × 0.5 = 1
    s = frames(s, SLOW, 100, 2);
    expect(s.ratio).toBe(1);
  });

  test("one late frame among frames on time changes nothing", () => {
    let s = startMotion(fullResolution(1));
    for (let i = 0; i < 50; i++) s = afterFrame(s, i % WINDOW === 0 ? SLOW : ON_TIME, 1);
    expect(s.ratio).toBe(1);
  });

  test("frames on time stay at full resolution", () => {
    const s = frames(startMotion(fullResolution(1)), ON_TIME, 1000, 1);
    expect(s.ratio).toBe(1);
  });

  test("frames on time for long enough step back up, to full and no higher", () => {
    let s = frames(startMotion(fullResolution(1)), SLOW, 3 * WINDOW, 1);
    expect(s.ratio).toBe(0.5);
    s = frames(s, ON_TIME, RETRY_FRAMES - 1, 1);
    expect(s.ratio).toBe(0.5);
    s = frames(s, ON_TIME, 1, 1);
    expect(s.ratio).toBeCloseTo(0.5 / 0.75, 12); // 0.6667
    s = frames(s, ON_TIME, 3 * RETRY_FRAMES, 1);
    expect(s.ratio).toBe(1); // 0.6667 / 0.75 = 0.8889, then 1.185 held at the device's 1
  });

  test("stopping draws at full resolution; the next motion starts where the last one settled", () => {
    const moving = frames(startMotion(fullResolution(2)), SLOW, 3 * WINDOW, 2);
    expect(moving.ratio).toBe(1);
    const still = stopMotion(moving, 2);
    expect(still.ratio).toBe(2);
    expect(startMotion(still).ratio).toBe(1);
  });
});

describe("one view's frames, with the browser's clock and frames stood in for", () => {
  let queued: ((time: number) => void)[] = [];
  /** Shows the next frame at `time`: runs what was waiting for it. */
  const show = (time: number) => {
    const run = queued;
    queued = [];
    for (const f of run) f(time);
  };

  beforeEach(() => {
    vi.useFakeTimers();
    queued = [];
    vi.stubGlobal("window", { setTimeout, clearTimeout, devicePixelRatio: 2 });
    vi.stubGlobal("requestAnimationFrame", (f: (time: number) => void) => {
      queued.push(f);
      return queued.length;
    });
    vi.stubGlobal("cancelAnimationFrame", () => undefined);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  test("a frame slow to draw is not taken for a stop; a real stop draws once at full", () => {
    const ratios: number[] = [];
    let full = 0;
    const view = new AdaptiveResolution({ setPixelRatio: (r) => ratios.push(r) }, () => {
      full++;
    });
    // Twelve frames of 190 ms each: the drawing blocks the page, so the next frame and every
    // timer wait until it is done.
    let time = 0;
    for (let i = 0; i < 3 * WINDOW; i++) {
      view.drawing();
      view.drawn(time);
      vi.advanceTimersByTime(SLOW);
      time += SLOW;
      show(time);
    }
    // 2 → 1.5 → 1.125 → 1 (the floor), with no return to full on the way.
    expect(ratios).toEqual([2, 1.5, 1.125, 1]);
    expect(full).toBe(0);
    // Then nothing is drawn for 150 ms after the last frame: drawn once at full.
    vi.advanceTimersByTime(STOP_MS);
    expect(ratios.at(-1)).toBe(2);
    expect(full).toBe(1);
    view.dispose();
  });
});
