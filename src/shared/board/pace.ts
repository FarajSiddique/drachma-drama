import type { Action } from "./actions.ts";
import type { MatchEvent } from "./events.ts";
import type { Phase } from "./match.ts";

/**
 * How long everything takes to show, in milliseconds. The room adds these up before a bot acts or a player's clock
 * starts, and every screen shows events for this long. Change a number here and both sides follow.
 */
export const PACE = {
  /** From the start button to the first turn. */
  start: 2000,
  /** A player's time for one choice. */
  choice: 45_000,
  /** How long a player can be gone before a bot covers for them. */
  cover: 10_000,
  /** A bot waits this long, so everyone can read what it was offered. */
  botRoll: 500,
  botChoice: 1500,
  /** The option someone picked stays lit this long before it happens. */
  pick: 1000,
  /** The minigame's name, before it starts. */
  minigameIntro: 2000,
  /** The minigame starts after this long, even if someone is not ready. */
  ready: 20_000,
  /** The 3-2-1 after that. */
  countdown: 3000,
  /** One space of a walk. */
  step: 250,
} as const;

const EVENTS: Record<Exclude<MatchEvent["kind"], "moved">, number> = {
  turn: 600,
  rolled: 1100,
  swapped: 1200,
  paid: 600,
  claimed: 900,
  raised: 1100,
  handedOver: 700,
  fate: 2500,
  boonGained: 1200,
  boonUsed: 700,
  duel: 2600,
  eliminated: 3000,
  /** The arena holds for a second after the last hit, then the results card shows. */
  minigameEnded: 7000,
  waiting: 0,
};

export function eventMs(event: MatchEvent): number {
  if (event.kind === "moved") return event.steps * PACE.step;
  // The results card already shows the prizes.
  if (event.kind === "paid" && event.why === "minigame") return 0;
  return EVENTS[event.kind];
}

/** A roll has no card, so there is nothing to light up. */
export const pickMs = (action: Action): number => (action.kind === "roll" ? 0 : PACE.pick);

export function playedMs(action: Action | null, events: readonly MatchEvent[]): number {
  return events.reduce((sum, e) => sum + eventMs(e), action ? pickMs(action) : 0);
}

export const botMs = (phase: Phase): number => (phase.kind === "roll" ? PACE.botRoll : PACE.botChoice);
