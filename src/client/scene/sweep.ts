import { clamp } from "./math.ts";

/** Everything is in milliseconds, on the clock of `performance.now()`. */
export interface SweepTimes {
  /** When it hides everything. */
  coversAt: number;
  /** From its first flame until then, and from when it opens until it has gone. */
  half: number;
  /** How long it may keep covering while the next view is not on screen yet. */
  waits?: number;
}

/** One sweep of fire across the screen, over time. */
export class Sweep {
  readonly coversAt: number;
  private readonly half: number;
  private opensAt: number;

  constructor({ coversAt, half, waits = 0 }: SweepTimes) {
    this.coversAt = coversAt;
    this.half = half;
    this.opensAt = coversAt + waits;
  }

  /** The next view is there, so there is nothing left to wait for. */
  open(now: number): void {
    this.opensAt = Math.min(this.opensAt, Math.max(now, this.coversAt));
  }

  /** 0 is none, 1 covers everything and 2 is gone again. */
  amount(now: number): number {
    const since = now < this.opensAt ? Math.min(0, now - this.coversAt) : now - this.opensAt;
    return 1 + clamp(since / this.half, -1, 1);
  }
}
