import { eventMs, PACE } from "../../../shared/board/pace.ts";
import type { Seat } from "../../../shared/heroes.ts";
import { blowAt, DUEL } from "../../match/timing.ts";
import { clamp, item, leap, lerp, part, smooth, turnTo, type V3 } from "../../scene/math.ts";
import type { Cast } from "../cast.ts";
import { closeOn } from "../camera.ts";
import { place, type Place } from "../places.ts";
import { SPOTS } from "../styx.ts";
import { colorOf, GAIN, type Direct } from "./act.ts";

const { roll: ENTER, leave: LEAVE } = DUEL;
/** How long a pair of dice tumbles, in milliseconds. They show for the rest of the roll. */
const TUMBLE = 450;
/** From the wind-up to the blow. */
const WIND = 180;

interface Fighter {
  seat: Seat;
  from: Place;
  to: Place;
  stand: Place;
  bonus: number;
  wins: boolean;
}

/** They meet on the space, throw one die each until they differ, and the winner strikes. */
export const duel: Direct<"duel"> = (cast, { event, before, after }) => {
  const { challenger, owner, rolls, bonus, winner } = event;
  const space = before.players[challenger].at;
  const middle = item(SPOTS, space);
  const fighters = ([challenger, owner] as const).map((seat, i): Fighter => {
    const side = i === 0 ? -1 : 1;
    return {
      seat,
      from: place(before, seat),
      to: place(after, seat),
      stand: { at: [middle[0] + side * 1.15, middle[1], middle[2]], turn: -side * 1.25 },
      bonus: bonus[i === 0 ? 0 : 1],
      wins: seat === winner,
    };
  });
  const total = eventMs(event);
  const strike = blowAt(event) - WIND;
  cast.camera.shot = closeOn(middle, 0.8);
  // anyone else on the space steps back
  cast.stand = (seat) => {
    const spot = place(before, seat);
    if (before.players[seat].at !== space || before.shades.includes(seat)) return spot;
    return { ...spot, at: [lerp(middle[0], spot.at[0], 1.9), spot.at[1], lerp(middle[2], spot.at[2], 1.5)] };
  };

  return ({ u, dt, passes }) => {
    const ms = u * total;
    const at = (time: number): boolean => passes(time / total);
    for (const [i, fighter] of fighters.entries()) {
      if (ms < strike) wait(cast, fighter, part(ms, 0, ENTER), dt);
      else if (ms < total - LEAVE) blow(cast, fighter, ms - strike, dt);
      else leave(cast, fighter, part(ms, total - LEAVE, total), dt);
      const which = i === 0 ? 0 : 1;
      if (ms >= strike + WIND) cast.dice[which].root.visible = false;
      else if (ms > ENTER) roll(cast, fighter, which, { ms: ms - ENTER, rolls });
    }
    for (const n of rolls.keys()) {
      if (!at(ENTER + n * PACE.tie + TUMBLE)) continue;
      cast.jolts.shake(0.3);
      for (const { seat, bonus: extra } of fighters) {
        if (extra > 0) cast.words.say(`+${extra}`, cast.over(seat, 3.8), GAIN);
        // a tie: both step back for another go
        if (n < rolls.length - 1) cast.effects.ring(cast.at(seat), "#fff1c8", 1.8);
      }
    }
    if (at(strike + WIND)) {
      cast.jolts.shake(1.2);
      cast.jolts.flash(colorOf(winner), 0.45);
      cast.effects.burst([middle[0], middle[1] + 1.2, middle[2]], colorOf(winner), { count: 40, speed: 8 });
    }
  };
};

/** The last pair stays up until the blow. */
function roll(
  cast: Cast,
  { stand }: Fighter,
  which: 0 | 1,
  { ms, rolls }: { ms: number; rolls: [number, number][] },
): void {
  const n = Math.min(rolls.length - 1, Math.floor(ms / PACE.tie));
  const into = ms - n * PACE.tie;
  const over: V3 = [stand.at[0], stand.at[1] + 2.5, stand.at[2]];
  const shown = clamp((into - TUMBLE) / (PACE.tie - TUMBLE));
  cast.throwDie(which, over, item(rolls, n)[which], { turns: into / 700 + which, shown });
}

function wait(cast: Cast, { seat, from, stand }: Fighter, u: number, dt: number): void {
  const far = Math.hypot(from.at[0] - stand.at[0], from.at[2] - stand.at[2]);
  const height = far > 4 ? 4 : 0.8;
  cast.move(seat, {
    at: leap(from.at, stand.at, smooth(u), u < 1 ? height : 0),
    turn: turnTo(from.turn, stand.turn, u),
  });
  cast.pose(seat, u < 1 ? "hop" : "idle", dt, u);
}

function blow(cast: Cast, { seat, stand, wins }: Fighter, ms: number, dt: number): void {
  const inward = Math.sign(stand.turn);
  const hit = part(ms, WIND, WIND + 120);
  if (wins) {
    const lunge = Math.sin(part(ms, WIND * 0.5, WIND + 360) * Math.PI) * 0.7;
    cast.move(seat, { at: [stand.at[0] + inward * lunge, stand.at[1], stand.at[2]], turn: stand.turn });
    if (ms < WIND + 360) cast.pose(seat, "strike", dt, ms / (WIND / 0.3));
    else cast.pose(seat, "cheer", dt);
    return;
  }
  cast.move(seat, { at: [stand.at[0] - inward * 0.8 * smooth(hit), stand.at[1], stand.at[2]], turn: stand.turn });
  cast.pose(seat, hit > 0 ? "stun" : "idle", dt);
}

function leave(cast: Cast, { seat, to, stand, wins }: Fighter, u: number, dt: number): void {
  const inward = Math.sign(stand.turn);
  const from: V3 = wins ? stand.at : [stand.at[0] - inward * 0.8, stand.at[1], stand.at[2]];
  const far = Math.hypot(from[0] - to.at[0], from[2] - to.at[2]);
  cast.move(seat, { at: leap(from, to.at, smooth(u), far > 4 ? 4 : 0.8), turn: turnTo(stand.turn, to.turn, u) });
  cast.pose(seat, u < 1 ? "hop" : "idle", dt, u);
}
