import { NAMES } from "../../../shared/names.ts";
import { BOON_MARKS, SPACE_MARKS } from "../../match/icons.ts";
import type { Direct } from "./act.ts";

/** The card covers the board, and what it does is the next event. */
export const fate: Direct<"fate"> = (cast, { event: { seat } }) => {
  const { color } = SPACE_MARKS.fate;
  return ({ passes }) => {
    if (!passes(0)) return;
    cast.effects.ring(cast.at(seat), color, 3.2, 0.7);
    cast.effects.burst(cast.at(seat, 0.4), color, { count: 28, speed: 3, up: 8 });
  };
};

export const boonGained: Direct<"boonGained"> = (cast, { event: { seat, boon } }) => {
  const { color } = BOON_MARKS[boon];
  return ({ u, dt, passes }) => {
    if (passes(0.1)) {
      cast.jolts.flash(color, 0.22);
      cast.effects.ring(cast.at(seat), color, 3, 0.7);
      cast.effects.burst(cast.at(seat, 0.4), color, { count: 40, speed: 3, up: 9, life: 1 });
      cast.words.say(NAMES.boons[boon], cast.over(seat), color);
    }
    if (u > 0.1 && u < 0.95) cast.pose(seat, "cheer", dt);
  };
};

export const boonUsed: Direct<"boonUsed"> = (cast, { event: { seat, boon } }) => {
  const { color } = BOON_MARKS[boon];
  return ({ passes }) => {
    if (!passes(0.05)) return;
    cast.effects.ring(cast.at(seat), color, 2.8, 0.6);
    cast.effects.burst(cast.at(seat, 1.2), color, { count: 30, speed: 4, up: 5 });
    // clear of the dice, which come next
    cast.words.say(NAMES.boons[boon], cast.over(seat, 4), color);
  };
};
