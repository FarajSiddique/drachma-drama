import type { MatchState } from "../../shared/board/match.ts";
import { SPACE_COUNT } from "../../shared/board/spaces.ts";
import { SEATS, type Seat } from "../../shared/heroes.ts";
import { item, type V3 } from "../scene/math.ts";
import { SPOTS } from "./styx.ts";

export interface Place {
  at: V3;
  /** Which way the hero faces, as a turn around the vertical. */
  turn: number;
}

/** In front of the hound, in the order players went out. */
const SHADE_SPOTS: readonly V3[] = [
  [-3.5, -0.35, 1.9],
  [3.5, -0.35, 1.9],
  [0, -0.35, 2.4],
  [1.8, -0.35, 2.3],
];

/** Where a hero stands. Whoever's turn it is gets the middle of the space, and the others stand around them. */
export function place(match: MatchState, seat: Seat): Place {
  const out = match.shades.indexOf(seat);
  if (out >= 0) {
    const at = item(SHADE_SPOTS, out);
    return { at, turn: at[0] * -0.06 };
  }
  const space = match.players[seat].at;
  const crowded = SEATS.some((s) => s !== seat && !match.shades.includes(s) && match.players[s].at === space);
  let at = item(SPOTS, space);
  if (crowded && match.turn !== seat) {
    const a = Math.PI + ((seat - 0.4) / 2.6) * Math.PI;
    at = [at[0] + Math.cos(a) * 1.25, at[1], at[2] + Math.sin(a) * 0.95];
  }
  const next = item(SPOTS, (space + 1) % SPACE_COUNT);
  // turned partly toward the next space, so faces stay visible
  return { at, turn: Math.atan2(next[0] - at[0], next[2] - at[2]) * 0.45 };
}
