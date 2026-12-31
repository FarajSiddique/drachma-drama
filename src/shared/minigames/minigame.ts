import type { Random } from "../board/chance.ts";
import type { Seat } from "../heroes.ts";

export const MINIGAME_IDS = ["hound", "chariot", "fleece"] as const;
export type MinigameId = (typeof MINIGAME_IDS)[number];
/** The ones that are built. A match only picks from these. */
export const PLAYABLE_MINIGAMES: readonly MinigameId[] = ["hound"];

export const TICK_RATE = 30;
/** Rules count in whole ticks, so the server and a predicting client can never disagree by a rounding error. */
export const ticks = (seconds: number): number => Math.round(seconds * TICK_RATE);

/** What one player is pressing this tick. `x` is right and `y` is towards the camera. Longer than 1 counts as 1. */
export interface Input {
  x: number;
  y: number;
  dash: boolean;
  strike: boolean;
}

/** One seat's line on the results card. */
export interface Placed {
  seat: Seat;
  /** Level with someone, so a coin flip decided which of them came first. */
  tied: boolean;
}

/**
 * One minigame's rules. The server runs it for real, and the client runs the same code to predict its own hero.
 * State is plain data. Randomness comes from `random`, never Math.random, so tests can repeat a round.
 */
export interface MinigameRules<State, Event, Place extends Placed> {
  id: MinigameId;
  /** Seconds. */
  duration: number;
  create(random: Random): State;
  /**
   * Advance one tick of 1 / TICK_RATE seconds, and say who did what to whom, for sparks and sounds.
   * Does nothing once the round is over.
   */
  step(state: State, inputs: Record<Seat, Input>, random: Random): Event[];
  /** Advance one tick for one hero alone, with nothing that depends on chance or on what others press. */
  predict(state: State, seat: Seat, input: Input): void;
  /** Only reads the state, so any seat can switch between a player and a bot on any tick. */
  bot(state: State, seat: Seat, random: Random): Input;
  over(state: State): boolean;
  /** From first place to last. Ties are settled by `random`, so call it once per round. */
  results(state: State, random: Random): Place[];
}
