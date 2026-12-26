/**
 * B0.5 T22 (D-057): the drawing resolution of the plan and 3D views while they move. Screen
 * only: it changes how many pixels are drawn, never what is drawn.
 *
 * While a view moves and its frames are slow, it is drawn with fewer pixels; as soon as it stops
 * it is drawn once more at full sharpness. A computer that draws on time never leaves full
 * resolution. The numbers:
 *
 * - A frame's time is measured from the frame a view is drawn in to the next frame the browser
 *   shows, so it counts everything the drawing costs (also the work after our code returns),
 *   and not how often the pointer moves.
 * - `WINDOW` = 4: the median of the last 4 frames. One late frame alone does not count; and a
 *   frame of the large model drawn in software takes about 190 ms, so 4 frames notice it within
 *   0.8 s, where 8 would take 1.5 s.
 * - `SLOW_MS` = 20: a frame that misses the screen's 60 Hz beat takes 33 ms or more, one on
 *   time 16.7 ms; 20 ms lies between with room for the clock's blur.
 * - `ON_TIME_MS` = 17.5: a frame within one screen frame at 60 Hz, with the same room. A frame
 *   cannot take less than one screen frame, so "under 12 ms" could never be seen.
 * - `STEP` = 0.75 a step: about 56% of the pixels each time (0.75²), so the floor is reached in
 *   three steps.
 * - `FLOOR` = 0.5 × the device's pixel ratio: a quarter of the pixels, the setting measured at
 *   97% of frames inside 33 ms for 5,000 boxes in software.
 * - `RETRY_FRAMES` = 300: after 5 s of frames on time it tries one step sharper, in case the
 *   view now shows less. A try that is too slow costs about 4 late frames, so trying at most
 *   once in 5 s loses under 2% of frames.
 * - `STOP_MS` = 150: a view is still when nothing was drawn for 150 ms after its last frame was
 *   shown: nine screen frames, longer than the gap between pointer moves of a slow hand. It is
 *   counted from the frame after the drawing, so a frame that is slow to draw is not a stop.
 * - The next motion starts at the resolution the last one settled on, so a pause in a long turn
 *   does not pay for the steps down again.
 */
export const WINDOW = 4;
export const SLOW_MS = 20;
export const ON_TIME_MS = 17.5;
export const STEP = 0.75;
export const FLOOR = 0.5;
export const RETRY_FRAMES = 300;
export const STOP_MS = 150;

export interface Resolution {
  /** The pixel ratio drawn at now. */
  ratio: number;
  /** Where the next motion starts: where the last one settled. */
  learned: number;
  /** The times of the last frames at this ratio, ms. */
  recent: number[];
  /** Frames on time in a row at this ratio. */
  onTime: number;
}

export function fullResolution(device: number): Resolution {
  return { ratio: device, learned: device, recent: [], onTime: 0 };
}

export function startMotion(s: Resolution): Resolution {
  return { ...s, ratio: s.learned, recent: [], onTime: 0 };
}

export function stopMotion(s: Resolution, device: number): Resolution {
  return { ...s, ratio: device, recent: [], onTime: 0 };
}

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length / 2;
  return sorted.length % 2 === 1
    ? (sorted[Math.floor(mid)] ?? 0)
    : ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
};

/** The resolution after one more frame of `frameMs` while the view moves. */
export function afterFrame(s: Resolution, frameMs: number, device: number): Resolution {
  const recent = [...s.recent, frameMs].slice(-WINDOW);
  const onTime = frameMs <= ON_TIME_MS ? s.onTime + 1 : 0;
  const floor = FLOOR * device;
  const change = (ratio: number): Resolution => ({ ratio, learned: ratio, recent: [], onTime: 0 });
  if (recent.length === WINDOW && median(recent) > SLOW_MS && s.ratio > floor) {
    return change(Math.max(floor, s.ratio * STEP));
  }
  if (onTime >= RETRY_FRAMES && s.ratio < device) return change(Math.min(device, s.ratio / STEP));
  return { ...s, recent, onTime };
}

/** What a view's renderer must offer. */
export interface Drawer {
  setPixelRatio(ratio: number): void;
}

/** What draws a view, as this module needs it from the 3D library. */
export interface Canvas extends Drawer {
  getPixelRatio(): number;
}

/**
 * Keeps a new ratio until the view is drawn next (B0.24 point 13). The 3D library empties the
 * canvas when the ratio changes, so a change between two drawings showed an empty view until the
 * next one.
 */
export class AtNextDrawing implements Drawer {
  private next: number;

  constructor(private readonly canvas: Canvas) {
    this.next = canvas.getPixelRatio();
  }

  setPixelRatio(ratio: number): void {
    this.next = ratio;
  }

  /** The view is drawn now. */
  apply(): void {
    if (this.canvas.getPixelRatio() !== this.next) this.canvas.setPixelRatio(this.next);
  }
}

/**
 * Follows one view's frames: call `drawn` each time the view draws, inside the frame it draws
 * in. `full` draws the view at once, at the ratio now set; it is called once when the view
 * stops, if it was drawn with fewer pixels.
 */
export class AdaptiveResolution {
  private state: Resolution;
  private moving = false;
  private stopTimer = 0;
  private probe = 0;

  constructor(
    private readonly drawer: Drawer,
    private readonly full: () => void,
    private readonly device: () => number = () => window.devicePixelRatio,
  ) {
    this.state = fullResolution(device());
    drawer.setPixelRatio(this.state.ratio);
  }

  /** The view is about to draw: sets the ratio for this frame. */
  drawing(): void {
    if (!this.moving) {
      this.moving = true;
      this.set(startMotion(this.state));
    }
    window.clearTimeout(this.stopTimer);
  }

  /** The view has drawn in the frame of `time`: the next frame tells what it cost. The view is
   * still when nothing more is drawn for `STOP_MS` after that next frame, so a slow frame is
   * never taken for a stop. */
  drawn(time: number): void {
    if (this.probe !== 0) return;
    this.probe = requestAnimationFrame((next) => {
      this.probe = 0;
      if (this.moving) this.set(afterFrame(this.state, next - time, this.device()));
      window.clearTimeout(this.stopTimer);
      this.stopTimer = window.setTimeout(() => {
        this.stop();
      }, STOP_MS);
    });
  }

  dispose(): void {
    window.clearTimeout(this.stopTimer);
    cancelAnimationFrame(this.probe);
  }

  private stop(): void {
    this.moving = false;
    const was = this.state.ratio;
    this.set(stopMotion(this.state, this.device()));
    if (this.state.ratio !== was) this.full();
  }

  private set(next: Resolution): void {
    const was = this.state.ratio;
    this.state = next;
    if (next.ratio !== was) this.drawer.setPixelRatio(next.ratio);
  }
}
