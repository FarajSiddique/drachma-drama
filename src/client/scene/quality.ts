export interface Quality {
  /** Share of the full resolution, each way. */
  readonly scale: number;
  readonly shadows: boolean;
  readonly glow: boolean;
}
/** Best first. Outlines and colors never change, because they are the look. */
const STEPS = [
  { scale: 1, shadows: true, glow: true },
  { scale: 0.8, shadows: true, glow: true },
  { scale: 0.65, shadows: true, glow: true },
  { scale: 0.65, shadows: false, glow: true },
  { scale: 0.65, shadows: false, glow: false },
] as const satisfies readonly Quality[];

/** Milliseconds between frames that count as slow: under about 45 a second. */
const SLOW = 22;
/** How long to watch before deciding, and frames to ignore after a change while the graphics card adjusts. */
const WATCH = 2000;
const FEWEST = 8;
const SETTLE = 5;

/** Watches how long frames take and steps quality down when they are slow. It never steps up by itself. */
export class QualityControl {
  private step = 0;
  private frames: number[] = [];
  private skip = SETTLE;
  /** How slow it was at full quality. */
  private before = 0;
  private done = false;

  get quality(): Quality {
    return STEPS[this.step] ?? STEPS[0];
  }

  /** Forgets recent frames, because the tab was hidden or the scene changed. */
  settle(): void {
    this.frames = [];
    this.skip = SETTLE;
  }

  /** Takes the time since the last frame. True means `quality` changed. */
  frame(ms: number): boolean {
    if (this.done) return false;
    if (this.skip > 0) {
      this.skip--;
      return false;
    }
    this.frames.push(ms);
    if (this.frames.length < FEWEST || this.frames.reduce((sum, f) => sum + f, 0) < WATCH) return false;
    // the middle frame, so one long pause does not count as a slow computer
    const typical = this.frames.toSorted((a, b) => a - b)[Math.floor(this.frames.length / 2)] ?? 0;
    this.settle();
    return typical > SLOW && this.lower(typical);
  }

  private lower(typical: number): boolean {
    if (this.step === 0) this.before = typical;
    if (this.step < STEPS.length - 1) {
      this.step++;
      return true;
    }
    this.done = true;
    if (typical < this.before * 0.9) return false;
    // Nothing helped, so drawing is not what is slow. Browsers saving battery draw 30 frames a second whatever we do.
    this.step = 0;
    return true;
  }
}
