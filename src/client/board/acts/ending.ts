import type { MatchState, Phase } from "../../../shared/board/match.ts";
import { PACE } from "../../../shared/board/pace.ts";
import type { Seat } from "../../../shared/heroes.ts";
import { finalCount } from "../../match/count.ts";
import { item, leap, part, smooth, turnTo } from "../../scene/math.ts";
import { closeOn } from "../camera.ts";
import type { Cast } from "../cast.ts";
import { lead, place } from "../places.ts";
import { PLOTS } from "../styx.ts";
import { colorOf, GAIN, type Act, type Beat, type Direct } from "./act.ts";
import { roar } from "./minigame.ts";

type Over = Extract<Phase, { kind: "over" }>;

/** Most choices open at once. A minigame and the end of the match are shown first. */
export const waiting: Direct<"waiting"> = (cast, { event: { phase }, before, after }) => {
  if (phase.kind === "minigame") return roar(cast);
  return phase.kind === "over" ? ending(cast, phase, before, after) : () => {};
};

function ending(cast: Cast, { standings, by }: Over, before: MatchState, after: MatchState): Act {
  const crown = crowned(cast, lead(after), before, after);
  if (by === "elimination") return (beat) => crown(beat.u, beat);
  const counting = PACE.count / (PACE.count + PACE.winner);
  const count = counted(cast, before, standings);
  return (beat) => {
    if (beat.u < counting) count(beat, counting);
    else crown(part(beat.u, counting, 1), beat);
  };
}

/** Each player's shrines light up, from last place to first. */
function counted(cast: Cast, match: MatchState, standings: readonly Seat[]): (beat: Beat, share: number) => void {
  const tallies = finalCount(match, standings);
  cast.camera.shot = "whole";
  // nobody walks to the gate until the count is over
  cast.stand = (seat) => place(match, seat);
  return ({ u, dt, passes }, share) => {
    for (const { seat, from, to, shrines } of tallies) {
      if (passes(from * share)) cast.effects.ring(cast.at(seat), colorOf(seat), 3.4, 0.8);
      if (u >= from * share && u < to * share) cast.pose(seat, "cheer", dt);
      for (const { space, worth, at } of shrines) {
        const plot = item(PLOTS, space);
        if (passes(at * share)) {
          cast.effects.ring(plot, colorOf(seat), 3.4, 0.7);
          cast.effects.burst(plot, colorOf(seat), { count: 16, up: 8, size: 0.14 });
          cast.words.say(`+${worth}`, [plot[0], plot[1] + 2.6, plot[2]], GAIN);
        }
        const hop = part(u, at * share, at * share + 0.04);
        item(cast.spaces, space).building?.scale.setScalar(1 + Math.sin(hop * Math.PI) * 0.35);
      }
    }
  };
}

/** The winner leaps to the gate and cheers. The camera waits for them there. */
function crowned(cast: Cast, winner: Seat, before: MatchState, after: MatchState): (u: number, beat: Beat) => void {
  const [from, to] = [place(before, winner), place(after, winner)];
  const far = Math.hypot(from.at[0] - to.at[0], from.at[2] - to.at[2]);
  let [started, landed] = [false, false];
  return (u, { dt }) => {
    if (!started) {
      started = true;
      // the last shrine can still be mid-hop
      for (const { building } of cast.spaces) building?.scale.setScalar(1);
      cast.camera.shot = closeOn(to.at, 0.8);
      cast.stand = (seat) => place(after, seat);
    }
    const v = part(u, 0.05, 0.38);
    cast.move(winner, { at: leap(from.at, to.at, smooth(v), far > 4 ? 6 : 1), turn: turnTo(from.turn, to.turn, v) });
    cast.pose(winner, v < 1 ? "hop" : "cheer", dt, v);
    if (v < 1 || landed) return;
    landed = true;
    cast.jolts.shake(0.8);
    cast.jolts.flash(colorOf(winner), 0.3);
    cast.effects.ring(to.at, colorOf(winner), 4, 0.8);
    cast.effects.burst(to.at, colorOf(winner), { count: 60, speed: 6, up: 11, life: 1.3 });
    cast.effects.burst(to.at, GAIN, { count: 40, speed: 4, up: 12, life: 1.5 });
  };
}
