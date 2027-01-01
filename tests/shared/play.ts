import { tradingBot } from "../../src/shared/board/bot-trade.ts";
import { shuffle, type Random } from "../../src/shared/board/chance.ts";
import type { MatchEvent } from "../../src/shared/board/events.ts";
import { actor, type MatchState } from "../../src/shared/board/match.ts";
import { createMatch, finishMinigame, play, type Played } from "../../src/shared/board/rules.ts";
import { SEATS, type Seat } from "../../src/shared/heroes.ts";
import type { Input, MinigameRules } from "../../src/shared/minigames/minigame.ts";

/** The same numbers every time for the same seed (mulberry32). */
export function seeded(seed: number): Random {
  let state = seed;
  return () => {
    state = (state + 0x6d_2b_79_f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** One bot choice, or a minigame that ends in a random order. */
export function botStep(match: MatchState, random: Random): Played {
  const seat = actor(match);
  const action = tradingBot(match, random, SEATS);
  const played =
    seat === null || action === null
      ? finishMinigame(match, shuffle(SEATS, random), random)
      : play(match, seat, action, random);
  if (!played) throw new Error(`Refused ${JSON.stringify(action)} during ${JSON.stringify(match.phase)}`);
  return played;
}

export interface BotMatch {
  start: MatchState;
  end: MatchState;
  /** One list per action. */
  steps: MatchEvent[][];
}

/** A whole match with four bots. */
export function playBots(random: Random): BotMatch {
  const start = createMatch("styx", random);
  const steps: MatchEvent[][] = [];
  let end = start;
  while (end.phase.kind !== "over") {
    const { match, events } = botStep(end, random);
    end = match;
    steps.push(events);
  }
  return { start, end, steps };
}

/** What four bots press this tick. */
export const botInputs = <State>(
  rules: Pick<MinigameRules<State, never, never>, "bot">,
  state: State,
  random: Random,
): Record<Seat, Input> => ({
  0: rules.bot(state, 0, random),
  1: rules.bot(state, 1, random),
  2: rules.bot(state, 2, random),
  3: rules.bot(state, 3, random),
});
