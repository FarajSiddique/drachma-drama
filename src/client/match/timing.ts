import type { MatchEvent } from "../../shared/board/events.ts";
import { eventMs, PACE } from "../../shared/board/pace.ts";

/** Moments inside an event that both the board and the cards over it have to agree on. */

type Duel = Extract<MatchEvent, { kind: "duel" }>;

/** Milliseconds, at normal speed. */
export const DUEL = {
  /** Both have taken their places, and the first dice go up. */
  roll: 450,
  /** How long a pair of dice tumbles. They show for the rest of the roll. */
  tumble: 450,
  /** From the last dice landing to the blow. */
  blow: 330,
  /** They walk off this long before it is over. */
  leave: 450,
} as const;
/** When pair `n` of the dice lands, counted from 0. */
export const landsAt = (n: number): number => DUEL.roll + n * PACE.tie + DUEL.tumble;
/** When the winner strikes. Nothing may say who wins before this. */
export const blowAt = ({ rolls }: Duel): number => DUEL.roll + rolls.length * PACE.tie + DUEL.blow;

/** The point of an event, from 0 to 1, when what it leads to may be told. */
export function toldAt(event: MatchEvent): number {
  if (event.kind === "duel") return blowAt(event) / eventMs(event);
  if (event.kind === "eliminated") return 0.12;
  if (event.kind === "minigameEnded") return 0;
  if (event.kind === "waiting" && event.phase.kind === "over") return 1 - (PACE.winner * 0.62) / eventMs(event);
  return 0.35;
}
