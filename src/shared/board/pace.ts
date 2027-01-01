import type { Action } from "./actions.ts";
import type { MatchEvent, PaidFor } from "./events.ts";
import type { Phase } from "./match.ts";

/**
 * How long everything takes to show, in milliseconds. The room adds these up before a bot acts or a player's clock
 * starts, and every screen shows events for this long. Change a number here and both sides follow.
 */
export const PACE = {
  /** From the start button to the first turn. */
  start: 2000,
  /** A player's time for one choice. `choiceMs` says which of these two applies. */
  choice: 45_000,
  /** The same for a trade. It is shorter because it is not their turn, and three people are waiting. */
  answer: 30_000,
  /** How long a player can be gone before a bot covers for them. */
  cover: 10_000,
  /** A bot waits this long, so everyone can read what it was offered. */
  botRoll: 500,
  botChoice: 1500,
  botAnswer: 2000,
  /** The option someone picked stays lit this long before it happens. */
  pick: 1000,
  /** The answer to a trade stays longer, because there is a whole deal to read. */
  answered: 2000,
  /** Into a minigame: the hound roars, then fire sweeps across the screen. */
  minigameIntro: 2500,
  /** The minigame starts after this long, even if someone is not ready. */
  ready: 20_000,
  /** The 3-2-1 after that. */
  countdown: 3000,
  /** Out of it: the arena holds for a second after the last hit, then its results card shows. */
  minigameResults: 7000,
  /** Fire sweeping across the screen, covering everything halfway through. */
  sweep: 900,
  /** One space of a walk. */
  step: 250,
  /** A duel without ties, and what each tie adds. */
  duel: 3200,
  tie: 800,
  /** Adding up money and property after the last round, then the winner. */
  count: 7000,
  winner: 3000,
} as const;

type Fixed = Exclude<MatchEvent["kind"], "moved" | "duel" | "paid" | "waiting">;
const EVENTS: Record<Fixed, number> = {
  turn: 600,
  rolled: 1100,
  swapped: 1400,
  claimed: 1100,
  raised: 1200,
  handedOver: 800,
  fate: 2500,
  boonGained: 1100,
  boonUsed: 600,
  eliminated: 4000,
  // lands as the fire covers the screen, so the arena can give way to the board unseen
  minigameEnded: PACE.minigameResults + PACE.sweep / 2,
};
/** Short when another event says it better, and long when the money has to cross the board. */
const PAID: Record<PaidFor, number> = {
  gate: 500,
  shrine: 300,
  temple: 300,
  toll: 1000,
  trade: 1000,
  duel: 1000,
  thief: 1500,
  fate: 700,
  boon: 400,
  minigame: 850,
  gift: 1400,
};

export function eventMs(event: MatchEvent): number {
  switch (event.kind) {
    case "moved":
      return event.steps * PACE.step;
    case "duel":
      return PACE.duel + (event.rolls.length - 1) * PACE.tie;
    case "paid":
      return PAID[event.why];
    case "waiting":
      return waitingMs(event.phase);
    default:
      return EVENTS[event.kind];
  }
}

/** Most choices open at once. A minigame and the end of the match are shown first. */
function waitingMs(phase: Phase): number {
  if (phase.kind === "minigame") return PACE.minigameIntro;
  if (phase.kind !== "over") return 0;
  return phase.by === "rounds" ? PACE.count + PACE.winner : PACE.winner;
}

/** A roll or a new offer has no card yet, so there is nothing to light up. */
export function pickMs({ kind }: Action): number {
  if (kind === "roll" || kind === "offer") return 0;
  return kind === "accept" || kind === "decline" ? PACE.answered : PACE.pick;
}

export function playedMs(action: Action | null, events: readonly MatchEvent[]): number {
  return events.reduce((sum, e) => sum + eventMs(e), action ? pickMs(action) : 0);
}

export function botMs({ kind }: Phase): number {
  if (kind === "trade") return PACE.botAnswer;
  return kind === "roll" ? PACE.botRoll : PACE.botChoice;
}

/** A player's time for this choice. */
export const choiceMs = ({ kind }: Phase): number => (kind === "trade" ? PACE.answer : PACE.choice);
