import type * as T from "three";
import { hash, lerp, part, smooth, TAU, type V3 } from "../../scene/math.ts";
import type { Cast } from "../cast.ts";
import { closeOn } from "../camera.ts";
import { place } from "../places.ts";
import type { Direct } from "./act.ts";

const GREEN = "#2df09a";

/** River fire around a place, `size` from 0 to 1. */
function burn(fires: readonly T.Object3D[], [x, y, z]: V3, size: number): void {
  fires.forEach((fire, i) => {
    const a = (i / fires.length) * TAU;
    fire.visible = size > 0.01;
    fire.position.set(x + Math.cos(a) * 0.6, y - 0.15, z + Math.sin(a) * 0.6);
    fire.scale.setScalar(Math.max(0.01, size * (0.9 + hash(i) * 0.6)));
  });
}

/** They fall, river fire takes them, and they rise beside the hound as a shade. */
export const eliminated: Direct<"eliminated"> = (cast: Cast, { event: { seat }, before, after }) => {
  const [from, to] = [place(before, seat), place(after, seat)];
  cast.camera.shot = closeOn(from.at, 0.85);
  cast.ringed = false;
  return ({ u, dt, passes }) => {
    const gone = u >= 0.52;
    if (!gone) {
      const fall = smooth(part(u, 0.02, 0.14));
      cast.move(seat, { at: from.at, turn: lerp(from.turn, 0, fall) });
      cast.pose(seat, u < 0.08 ? "stun" : "kneel", dt);
      burn(cast.fires, from.at, smooth(part(u, 0.22, 0.4)) * (1 - part(u, 0.47, 0.52)));
    } else {
      const up = smooth(part(u, 0.62, 0.82));
      const [x, y, z] = to.at;
      cast.move(seat, { at: [x, lerp(y - 2.6, y, up), z], turn: to.turn });
      cast.pose(seat, up < 1 ? "kneel" : "idle", dt);
      burn(cast.fires, to.at, smooth(part(u, 0.58, 0.68)) * (1 - part(u, 0.8, 0.95)));
    }
    if (passes(0.1)) cast.jolts.shake(0.5);
    if (passes(0.4)) {
      cast.jolts.flash(GREEN, 0.25);
      cast.effects.burst([from.at[0], from.at[1] + 1, from.at[2]], GREEN, { count: 40, speed: 3, up: 9, life: 1 });
      cast.hero(seat).setShade(true);
    }
    if (passes(0.52)) {
      cast.camera.shot = closeOn(to.at, 0.95);
      // the way there can lead straight through the hound
      cast.camera.cut();
    }
    if (passes(0.66)) {
      cast.effects.ring([to.at[0], to.at[1] + 0.05, to.at[2]], GREEN, 3, 0.8);
      cast.effects.burst(to.at, GREEN, { count: 40, speed: 3, up: 9, life: 1 });
    }
  };
};
