import { shrineAt, type MatchState } from "../../../shared/board/match.ts";
import type { Seat } from "../../../shared/heroes.ts";
import { item, lerp, part, smooth } from "../../scene/math.ts";
import type { Cast } from "../cast.ts";
import { PLOTS } from "../styx.ts";
import { colorOf, spring, type Act, type Direct } from "./act.ts";

/** A shrine or temple springs out of the ground and its owner cheers. */
function rise(cast: Cast, { seat, space }: { seat: Seat; space: number }, after: MatchState): Act {
  const model = item(cast.spaces, space);
  const plot = item(PLOTS, space);
  const start = 0.12;
  return ({ u, dt, passes }) => {
    if (passes(start)) {
      model.show(shrineAt(after, space));
      cast.jolts.shake(0.5);
      cast.effects.ring(plot, colorOf(seat), 3.4, 0.7);
      cast.effects.burst(plot, colorOf(seat), { count: 34, up: 8 });
    }
    if (u < start) return;
    const size = spring(part(u, start, 1));
    model.building?.scale.set(lerp(0.6, 1, size), size, lerp(0.6, 1, size));
    if (u < 0.95) cast.pose(seat, "cheer", dt);
  };
}
export const claimed: Direct<"claimed"> = (cast, { event, after }) => rise(cast, event, after);
export const raised: Direct<"raised"> = (cast, { event, after }) => rise(cast, event, after);

/** One of possibly many, one after another, so the camera takes in the whole board. */
export const handedOver: Direct<"handedOver"> = (cast, { event: { space, from, to }, after }) => {
  const model = item(cast.spaces, space);
  const plot = item(PLOTS, space);
  cast.camera.shot = "whole";
  return ({ u, passes }) => {
    if (u < 0.45) {
      // given to a rival it dips and comes back up in their color, and the bank lets it crumble
      const size = 1 - smooth(part(u, 0.1, 0.45)) * (to === null ? 1 : 0.7);
      model.building?.scale.set(lerp(1, size, to === null ? 0.3 : 0), Math.max(0.01, size), 1);
      return;
    }
    if (passes(0.45)) {
      model.show(shrineAt(after, space));
      cast.effects.ring(plot, to === null ? "#b9a0c8" : colorOf(to), 3.2, 0.6);
      cast.effects.burst(plot, to === null ? "#8c7690" : colorOf(to), { count: 26, up: to === null ? 3 : 7 });
      if (to === null) cast.effects.burst(plot, colorOf(from), { count: 8 });
    }
    const size = spring(part(u, 0.45, 1));
    model.building?.scale.set(1, lerp(0.3, 1, size), 1);
  };
};
