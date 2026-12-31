import type { Seat } from "../heroes.ts";

export const MINIGAME_IDS = ["hound", "chariot", "fleece"] as const;
export type MinigameId = (typeof MINIGAME_IDS)[number];
/** The ones that are built. A match only picks from these. */
export const PLAYABLE_MINIGAMES: readonly MinigameId[] = ["hound"];

export const TICK_RATE = 30;

/** What one player is pressing this tick. */
export interface Input {
  /** Increases by one per tick, so the client can replay inputs the server has not seen yet. */
  seq: number;
  x: number;
  y: number;
  dash: boolean;
  strike: boolean;
}

/**
 * One minigame's rules. The server runs it for real, and the client runs the same code to predict its own hero.
 * State is plain data. Randomness comes from `random`, never Math.random, so tests can repeat a round.
 */
export interface MinigameRules<State> {
  id: MinigameId;
  /** Seconds. */
  duration: number;
  create(random: () => number): State;
  /** Advance one tick of 1 / TICK_RATE seconds. */
  step(state: State, inputs: Record<Seat, Input>, random: () => number): void;
  bot(state: State, seat: Seat, random: () => number): Input;
  over(state: State): boolean;
  /** Seats from first place to last. */
  ranking(state: State): Seat[];
}
