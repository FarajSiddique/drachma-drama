import type { Spot } from "../../shared/minigames/hound/state.ts";
import { approach } from "../scene/math.ts";

/** Closes about 95% of a gap in 100 ms. */
const RATE = 30;
/** A bigger gap than this is a real jump, such as coming back from a fall. */
const FAR = 4;

/** Hides corrections: when a hero turns out to be somewhere else, it slides there instead of jumping. */
export class Glide {
  private x = 0;
  private z = 0;

  /** The hero was about to be drawn at `from`, and belongs at `to`. */
  jumped(from: Spot, to: Spot): void {
    this.x += from.x - to.x;
    this.z += from.z - to.z;
    if (Math.hypot(this.x, this.z) > FAR) this.x = this.z = 0;
  }

  from({ x, z }: Spot, dt: number): Spot {
    const left = 1 - approach(RATE, dt);
    this.x *= left;
    this.z *= left;
    return { x: x + this.x, z: z + this.z };
  }
}
