/**
 * Frame times for the measurement tests (B0.5 checks V10 and V19). Each frame is timed by the
 * time `requestAnimationFrame` gives it, the moment the screen frame began: the time between
 * one frame and the next. Long tasks on the main thread are watched at the same time with a
 * `PerformanceObserver`.
 *
 * How a frame time is read. A 60 Hz screen shows a new picture only every 16.667 ms, so a frame
 * takes a whole number of screen frames: 16.667 ms when it is on time, 33.333 ms when it missed
 * one, and so on. The browser's clock is blurred on purpose to steps of 0.1 ms, so an on-time
 * frame reads anywhere from 16.6 to 16.8 ms. Each reading is therefore taken as the nearest whole
 * number of screen frames, and a budget is read as the nearest whole number of screen frames:
 * 16.7 ms is one screen frame (60 frames a second), 33 ms is two (30 frames a second), as the
 * owner decided (D-063, correcting D-059). The test checks the screen really runs at 60 Hz
 * before it uses this.
 */
import type { Page } from "@playwright/test";

/** One screen frame at 60 Hz, ms. */
export const SCREEN_FRAME = 1000 / 60;

/** What one measurement recorded. */
export interface Frames {
  /** Time between successive frames as the browser's clock read it, ms. */
  intervals: number[];
  /** Durations of the main thread's long tasks (over 50 ms by definition), ms. */
  longTasks: number[];
}

interface Recorder {
  times: number[];
  longTasks: number[];
  running: boolean;
  observer: PerformanceObserver;
}

/** Starts recording frames and long tasks in the page. */
export async function startFrames(page: Page): Promise<void> {
  await page.evaluate(() => {
    const r: Recorder = {
      times: [],
      longTasks: [],
      running: true,
      observer: new PerformanceObserver((list) => {
        for (const task of list.getEntries()) r.longTasks.push(task.duration);
      }),
    };
    r.observer.observe({ type: "longtask" });
    const tick = (t: number) => {
      r.times.push(t);
      if (r.running) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    (window as unknown as { frameRecorder: Recorder }).frameRecorder = r;
  });
}

/** Stops recording and returns what was recorded. */
export async function stopFrames(page: Page): Promise<Frames> {
  return page.evaluate(async () => {
    const r = (window as unknown as { frameRecorder: Recorder }).frameRecorder;
    r.running = false;
    // Long tasks are reported after they end: give the last one time to arrive.
    await new Promise((resolve) => setTimeout(resolve, 200));
    r.observer.disconnect();
    const intervals = r.times.slice(1).map((t, i) => t - (r.times[i] ?? t));
    return { intervals, longTasks: r.longTasks };
  });
}

/** How many screen frames a measured interval took: the nearest whole number, at least one. */
export function screenFrames(interval: number): number {
  return Math.max(1, Math.round(interval / SCREEN_FRAME));
}

/** Each frame's time: its whole number of screen frames, in ms. */
export function frameTimes(f: Frames): number[] {
  return f.intervals.map((d) => screenFrames(d) * SCREEN_FRAME);
}

/** The value below which `share` of the values fall (nearest rank). */
export function percentile(values: number[], share: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.max(1, Math.ceil(share * sorted.length));
  return sorted[rank - 1] ?? Number.NaN;
}

/** The share of frames whose frame time is no longer than `budget` ms. */
export function shareWithin(f: Frames, budget: number): number {
  const allowed = Math.max(1, Math.round(budget / SCREEN_FRAME));
  return f.intervals.filter((i) => screenFrames(i) <= allowed).length / f.intervals.length;
}

/** The median measured interval, ms: on a 60 Hz screen, 16.7. */
export function medianInterval(f: Frames): number {
  return percentile(f.intervals, 0.5);
}

/** One line for the log: count, median, 95th percentile, worst, the share inside budget, how
 * many frames missed one screen frame or more, and the long tasks. */
export function summary(name: string, f: Frames, budget: number): string {
  const ms = (v: number) => v.toFixed(1);
  const times = frameTimes(f);
  const missed = f.intervals.filter((d) => screenFrames(d) > 1).length;
  return (
    `${name}: ${String(f.intervals.length)} frames, p50 ${ms(percentile(times, 0.5))} ms, ` +
    `p95 ${ms(percentile(times, 0.95))} ms, worst ${ms(Math.max(...f.intervals))} ms, ` +
    `${(100 * shareWithin(f, budget)).toFixed(1)}% inside ${String(budget)} ms, ` +
    `${String(missed)} late by a screen frame or more; ` +
    `long tasks ${JSON.stringify(f.longTasks.map(Math.round))}`
  );
}
