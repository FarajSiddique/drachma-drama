import type { MatchState } from "../../../shared/board/match.ts";
import type { Seat } from "../../../shared/heroes.ts";
import { part, type V3 } from "../../scene/math.ts";
import type { Cast } from "../cast.ts";
import { apart, GAIN, GOLD, LOSS, type Act, type Direct } from "./act.ts";

const lost = (cast: Cast, seat: Seat, amount: number): void => cast.words.say(`−${amount}`, cast.over(seat), LOSS);

function gained(cast: Cast, seat: Seat, amount: number): void {
  cast.words.say(`+${amount}`, cast.over(seat), GAIN);
  cast.effects.burst(cast.at(seat, 1.4), GOLD, { count: 20, speed: 4 });
  cast.effects.ring(cast.at(seat), GOLD, 2.2);
}

export const paid: Direct<"paid"> = (cast, { event: { from, to, amount, why }, before }) => {
  if (why === "minigame" && to !== null) return prize(cast, to, amount);
  if (to === null) return from === null ? () => {} : spent(cast, from, amount, why === "fate");
  const giver = from ?? donor(before);
  if (giver === null) return ({ passes }) => (passes(0.1) ? gained(cast, to, amount) : undefined);
  // everyone pays at once here, so the camera holds still for all of them
  return handed(cast, { giver, pays: from !== null, to, amount, robbed: why === "thief", whole: why === "fate" });
};

/** A shade never holds the prize it gives away, so the event does not say who it came from. */
const donor = ({ phase }: MatchState): Seat | null => (phase.kind === "gift" ? phase.shade : null);

const spent = (cast: Cast, seat: Seat, amount: number, struck: boolean): Act => {
  return ({ dt, u, passes }) => {
    if (passes(0.05)) lost(cast, seat, amount);
    if (!struck) return;
    if (passes(0.05)) {
      cast.jolts.flash("#ff4030", 0.35);
      cast.jolts.shake(0.9);
      cast.effects.burst(cast.at(seat, 1.2), LOSS, { count: 24 });
    }
    if (u < 0.9) cast.pose(seat, "stun", dt);
  };
};

interface Handed {
  giver: Seat;
  /** False for a shade, whose gift was never their own money. */
  pays: boolean;
  to: Seat;
  amount: number;
  robbed: boolean;
  whole: boolean;
}
function handed(cast: Cast, { giver, pays, to, amount, robbed, whole }: Handed): Act {
  const [a, b] = [cast.at(giver, 1.3), cast.at(to, 1.3)];
  cast.camera.shot = whole ? "whole" : cast.pair(a, b);
  const height = 2 + apart(a, b) * 0.18;
  return ({ u, dt, passes }) => {
    if (pays && passes(0.15)) lost(cast, giver, amount);
    cast.coins.fly(a, b, part(u, 0.15, 0.85), height);
    if (robbed && u > 0.12 && u < 0.7) cast.pose(giver, "stun", dt);
    if (passes(0.72)) gained(cast, to, amount);
    if (u > 0.72) cast.pose(to, "cheer", dt);
  };
}

/** Falls from above onto a hero, with the whole board in view. */
function prize(cast: Cast, to: Seat, amount: number): Act {
  cast.camera.shot = "whole";
  const [x, y, z] = cast.at(to, 1);
  const above: V3 = [x, y + 9, z];
  return ({ u, dt, passes }) => {
    cast.coins.fly(above, [x, y, z], part(u, 0.3, 0.8), 0);
    if (passes(0.62)) gained(cast, to, amount);
    if (u > 0.62) cast.pose(to, "cheer", dt);
  };
}
