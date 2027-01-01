import type { Seat } from "../heroes.ts";
import type { Action } from "./actions.ts";
import type { Random } from "./chance.ts";
import { ECONOMY } from "./economy.ts";
import {
  actor,
  living,
  rivals,
  robbable,
  shrineAt,
  shrinesOf,
  worth,
  type BoonId,
  type MatchState,
  type Phase,
} from "./match.ts";
import { shrineWorth, templeCost } from "./spaces.ts";

/** Best first. A ward or a won duel saves a whole toll, which is worth far more than the gold. */
const BOON_ORDER: readonly BoonId[] = ["ward", "wrath", "gold", "swift"];

const bestBoon = (offer: readonly BoonId[]): BoonId => BOON_ORDER.find((b) => offer.includes(b)) ?? "gold";

/**
 * What a bot does with the choice the match is waiting for, whoever's it is: an empty seat, or a player who dropped
 * or ran out of time. Null when nobody has a choice to make.
 */
export function botAction(match: MatchState, random: Random): Action | null {
  const seat = actor(match);
  const { phase } = match;
  if (seat === null) return null;
  const { money } = match.players[seat];
  const { bot } = ECONOMY;
  const canSpare = (cost: number, keep: number): boolean => money - cost >= keep;
  switch (phase.kind) {
    case "roll":
      return { kind: "roll" };
    // `tradingBot` answers for a seat that is its own.
    case "trade":
      return { kind: "decline" };
    case "buy":
      return { kind: canSpare(shrineAt(match, phase.space).price, bot.keepAfterShrine) ? "claim" : "pass" };
    case "raise":
      return { kind: canSpare(templeCost(shrineAt(match, phase.space)), bot.keepAfterTemple) ? "raise" : "pass" };
    case "toll":
      return { kind: answerToll(match, seat, phase, random) };
    case "rob":
      return { kind: "rob", seat: victim(match, seat) };
    case "boon":
      return { kind: "boon", boon: bestBoon(phase.offer) };
    case "debt":
      return { kind: "handOver", spaces: cheapestCover(match, seat, phase.amount) };
    case "gift":
      return { kind: "gift", seat: lowest(living(match), (s) => worth(match, s)) };
    case "minigame":
    case "over":
      return null;
  }
}

function answerToll(
  match: MatchState,
  seat: Seat,
  { amount }: Extract<Phase, { kind: "toll" }>,
  random: Random,
): "pay" | "duel" | "ward" {
  const { money, boons } = match.players[seat];
  if (boons.includes("ward") && (amount >= ECONOMY.bot.wardFrom || amount > money)) return "ward";
  const doomed = amount > worth(match, seat);
  return doomed || boons.includes("wrath") || random() < ECONOMY.bot.gamble ? "duel" : "pay";
}

/** Whoever is winning, unless they do not have enough on them to be worth it. */
function victim(match: MatchState, seat: Seat): Seat {
  const money = (s: Seat): number => match.players[s].money;
  const leader = lowest(rivals(match, seat), (s) => -worth(match, s));
  return money(leader) >= ECONOMY.thief ? leader : lowest(robbable(match), (s) => -money(s));
}

/** Tries every combination, which is at most 2^12, and gives up the least it can. */
function cheapestCover(match: MatchState, seat: Seat, amount: number): number[] {
  let options: { spaces: number[]; total: number }[] = [{ spaces: [], total: 0 }];
  for (const space of shrinesOf(match, seat)) {
    const value = shrineWorth(shrineAt(match, space));
    options = options.flatMap((o) => [o, { spaces: [...o.spaces, space], total: o.total + value }]);
  }
  return lowest(
    options.filter((o) => o.total >= amount),
    (o) => o.total,
  ).spaces;
}

function lowest<T>(items: readonly T[], score: (item: T) => number): T {
  return items.reduce((best, item) => (score(item) < score(best) ? item : best));
}
