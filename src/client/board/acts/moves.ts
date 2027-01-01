import { applyEvent } from "../../../shared/board/events.ts";
import { SPACE_COUNT } from "../../../shared/board/spaces.ts";
import { item, leap, lerp, part, turnTo, type V3 } from "../../scene/math.ts";
import { place } from "../places.ts";
import { SPOTS } from "../styx.ts";
import { colorOf, GAIN, toward, type Direct } from "./act.ts";

export const turn: Direct<"turn"> = (cast, { event: { seat } }) => {
  cast.camera.follow = cast.hero(seat).root;
  return ({ passes }) => {
    if (passes(0.3)) cast.effects.ring(cast.at(seat), colorOf(seat), 2.2, 0.5);
  };
};

/** The dice land at this share of the roll. */
const LANDED = 0.45;

export const rolled: Direct<"rolled"> = (cast, { event: { seat, dice, bonus }, before }) => {
  const { at, turn: facing } = place(before, seat);
  return ({ u, dt, passes }) => {
    const jump = part(u, LANDED - 0.22, LANDED + 0.08);
    cast.move(seat, { at: [at[0], at[1] + Math.sin(jump * Math.PI) * 0.75, at[2]], turn: facing });
    if (jump > 0 && jump < 1) cast.pose(seat, "hop", dt, jump);
    for (const which of [0, 1] as const) {
      const over: V3 = [at[0] + (which - 0.5) * 1.35, at[1] + 2.75, at[2]];
      cast.throwDie(which, over, dice[which], { turns: u * 1.5 + which, shown: part(u, LANDED, 1) });
    }
    if (passes(LANDED)) {
      cast.jolts.shake(0.3);
      cast.effects.ring(at, colorOf(seat), 2.6);
      cast.effects.burst([at[0], at[1] + 3, at[2]], "#fff1c8", { count: 20 });
    }
    if (bonus > 0 && passes(0.6)) cast.words.say(`+${bonus}`, cast.over(seat, 4.1), GAIN);
  };
};

export const moved: Direct<"moved"> = (cast, { event, before, after }) => {
  const { seat, from, steps } = event;
  const spot = (step: number): V3 => item(SPOTS, (from + step) % SPACE_COUNT);
  const end = place(after, seat);
  let walked = -1;
  let facing = place(before, seat).turn;
  return ({ u, dt }) => {
    const step = Math.min(steps - 1, Math.floor(u * steps));
    const v = u * steps - step;
    const [a, b] = [spot(step), spot(step + 1)];
    if (step !== walked) {
      if (walked >= 0) {
        cast.effects.ring(a, colorOf(seat), 1.7, 0.35);
        facing = toward(spot(walked), a);
      }
      walked = step;
      // whoever stands on the way makes room
      const passing = applyEvent(before, { ...event, steps: step + 1 });
      cast.stand = (other) => place(passing, other);
    }
    const last = step === steps - 1;
    const heading = turnTo(facing, toward(a, b), part(v, 0, 0.4));
    cast.move(seat, { at: leap(a, b, v, 0.95), turn: last ? turnTo(heading, end.turn, part(v, 0.5, 1)) : heading });
    cast.pose(seat, v < 1 ? "hop" : "idle", dt, v);
    const left = steps - step - (v > 0.6 ? 1 : 0);
    cast.words.label(left > 0 ? String(left) : null, cast.over(seat));
  };
};

export const swapped: Direct<"swapped"> = (cast, { event: { seat, with: other }, before, after }) => {
  const flights = [seat, other].map((who) => ({ who, from: place(before, who), to: place(after, who) }));
  cast.camera.shot = cast.pair(place(before, seat).at, place(before, other).at);
  return ({ u, dt, passes }) => {
    const v = part(u, 0.2, 0.85);
    for (const { who, from, to } of flights) {
      const spin = Math.PI * 4 * v;
      cast.move(who, { at: leap(from.at, to.at, v, 5), turn: lerp(from.turn, to.turn, v) + spin });
      if (v > 0 && v < 1) cast.pose(who, "hop", dt, v);
      if (passes(0.2)) cast.effects.burst(from.at, colorOf(who), { count: 26, up: 7 });
      if (passes(0.85)) cast.effects.ring(to.at, colorOf(who), 2.8);
    }
    if (passes(0.85)) cast.jolts.shake(0.4);
  };
};
