import type { MatchEvent } from "../../../shared/board/events.ts";
import type { MatchState } from "../../../shared/board/match.ts";
import { HEROES, type Seat } from "../../../shared/heroes.ts";
import type { V3 } from "../../scene/math.ts";
import type { Cast } from "../cast.ts";

/** One picture of an animation. */
export interface Beat {
  /** From 0 when the event starts to 1 when it lands, whatever speed it plays at. */
  u: number;
  /** Seconds since the last picture. */
  dt: number;
  /** True once: on the first picture at or after this point. */
  readonly passes: (at: number) => boolean;
}
export type Act = (beat: Beat) => void;

/** One event, and the match on either side of it. */
export interface Cue<K extends MatchEvent["kind"]> {
  event: Extract<MatchEvent, { kind: K }>;
  before: MatchState;
  after: MatchState;
}
/** Sets one event up and returns what to do for each picture. At the end everything must be where `after` has it. */
export type Direct<K extends MatchEvent["kind"]> = (cast: Cast, cue: Cue<K>) => Act;

export const GAIN = "#ffe08a";
export const LOSS = "#ff6a5c";
export const GOLD = "#ffc84a";
export const colorOf = (seat: Seat): string => HEROES[seat].color;
/** Which way to face to look from one place to another. */
export const toward = (from: V3, to: V3): number => Math.atan2(to[0] - from[0], to[2] - from[2]);
export const apart = (a: V3, b: V3): number => Math.hypot(a[0] - b[0], a[2] - b[2]);
/** Shoots past full size and settles, for things that spring out of the ground. */
export const spring = (u: number): number => 1 - 2 ** (-9 * u) * Math.cos(11 * u) * (1 - u);
