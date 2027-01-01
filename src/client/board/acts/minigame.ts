import { part, smooth } from "../../scene/math.ts";
import type { Shot } from "../camera.ts";
import type { Act } from "./act.ts";
import type { Cast } from "../cast.ts";

const HOUND: Shot = { at: [0, 3.2, 14], look: [0, 3.9, -1.6], fov: 34 };

/** The hound rears up and roars. The screen adds the fire that follows. */
export function roar(cast: Cast): Act {
  cast.camera.shot = HOUND;
  return ({ u, passes }) => {
    cast.rear = smooth(part(u, 0.1, 0.4));
    if (passes(0.38)) {
      cast.jolts.shake(1.4);
      cast.jolts.flash("#ff7a1c", 0.25);
      cast.effects.ring([0, 0, 0.5], "#ff7a1c", 9, 0.9);
      cast.effects.burst([0, 3.5, 1.5], "#ff7a1c", { count: 50, speed: 9, up: 5, size: 0.12 });
    }
    if (passes(0.62)) cast.jolts.shake(0.9);
  };
}
