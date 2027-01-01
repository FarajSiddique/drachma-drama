import type { Seat } from "../heroes.ts";
import type { Action } from "./actions.ts";
import { botAction } from "./bot.ts";
import type { Random } from "./chance.ts";
import { ECONOMY } from "./economy.ts";
import { actor, living, shrineAt, shrinesOf, worth, type MatchState, type Trade } from "./match.ts";
import { SPACE_COUNT, toll, type Shrine } from "./spaces.ts";
import { afterTrade } from "./trade.ts";

const STEP = ECONOMY.tradeStep;

/**
 * What the bot in an empty seat does. It also trades, with whoever is in `partners`. A bot covering for a real player
 * uses `botAction`, which never gives away or buys anything that player would come back to.
 */
export function tradingBot(match: MatchState, random: Random, partners: readonly Seat[]): Action | null {
  const { phase } = match;
  const seat = actor(match);
  if (seat !== null && phase.kind === "roll" && !phase.offered) {
    const offer = bestOffer(match, seat, partners);
    if (offer) return offer;
  }
  return phase.kind === "trade" ? answer(match, phase.trade) : botAction(match, random);
}

/** Money and property, plus the tolls still to come in, less the ones still to pay. */
function prospects(match: MatchState, seat: Seat): number {
  const others = living(match).length - 1;
  let total = worth(match, seat);
  for (const shrine of match.spaces) {
    if (shrine.kind !== "shrine" || shrine.owner === null) continue;
    const share = shrine.owner === seat ? others : -1;
    total += share * tollsPerVisitor(match, shrine);
  }
  return total;
}

/** What one rival can expect to pay here in the rounds that are left. They stop on any one space once in 24 turns. */
function tollsPerVisitor(match: MatchState, shrine: Shrine): number {
  let sum = 0;
  for (let round = match.round; round <= ECONOMY.rounds; round++) sum += toll(shrine, match.spaces, round);
  return sum / SPACE_COUNT;
}

const withoutMoney = ({ give, take, ...seats }: Trade): Trade => ({
  ...seats,
  give: { ...give, money: 0 },
  take: { ...take, money: 0 },
});

/** The least money that leaves this player better off after swapping these shrines. Below 0, they would pay. */
function fairPrice(match: MatchState, seat: Seat, trade: Trade): number {
  const loss = prospects(match, seat) - prospects(afterTrade(match, withoutMoney(trade)), seat);
  return Math.floor(loss / STEP) * STEP + STEP;
}

/** What a player can pay and still keep a little, as a bot would. */
function spare(match: MatchState, seat: Seat): number {
  const left = match.players[seat].money - ECONOMY.bot.keepAfterShrine;
  return Math.max(0, Math.floor(left / STEP) * STEP);
}

function answer(match: MatchState, { from, to, give, take }: Trade): Action {
  const offered = give.money - take.money;
  if (give.spaces.length + take.spaces.length === 0) return { kind: offered > 0 ? "accept" : "decline" };
  const fair = fairPrice(match, to, { from, to, give, take });
  const price = Math.max(fair, -spare(match, to));
  if (offered >= price) return { kind: "accept" };
  const isCounter = from !== match.turn;
  const cannotPay = price > match.players[from].money || (fair < 0 && price >= 0);
  if (isCounter || cannotPay) return { kind: "decline" };
  return {
    kind: "counter",
    give: { spaces: take.spaces, money: Math.max(0, -price) },
    take: { spaces: give.spaces, money: Math.max(0, price) },
  };
}

/** Only for the last shrine of a set, at a price the bot would take in the rival's place. */
function bestOffer(match: MatchState, seat: Seat, partners: readonly Seat[]): Action | null {
  // Seats take turns, so nobody has to remember who offered when.
  if ((match.round + seat) % ECONOMY.bot.offerEvery !== 0) return null;
  const now = prospects(match, seat);
  let best: { trade: Trade; gain: number } | null = null;
  for (const wanted of lastOfSets(match, seat)) {
    const { owner, side } = shrineAt(match, wanted);
    if (owner === null || !partners.includes(owner)) continue;
    const others = shrinesOf(match, seat).filter((s) => shrineAt(match, s).side !== side);
    for (const spaces of [[], ...others.map((s) => [s])]) {
      const trade = priced(match, seat, owner, spaces, wanted);
      if (!trade) continue;
      const gain = prospects(afterTrade(match, trade), seat) - now;
      if (gain > (best?.gain ?? 0)) best = { trade, gain };
    }
  }
  if (!best) return null;
  const { to, give, take } = best.trade;
  return { kind: "offer", to, give, take };
}

/** Null if the bot cannot afford it. */
function priced(match: MatchState, from: Seat, to: Seat, spaces: number[], wanted: number): Trade | null {
  const trade: Trade = { from, to, give: { spaces, money: 0 }, take: { spaces: [wanted], money: 0 } };
  const price = Math.max(fairPrice(match, to, trade), -spare(match, to));
  if (price > spare(match, from)) return null;
  return {
    ...trade,
    give: { spaces, money: Math.max(0, price) },
    take: { spaces: [wanted], money: Math.max(0, -price) },
  };
}

/** Every shrine that is all this player needs to complete a set. */
function lastOfSets(match: MatchState, seat: Seat): number[] {
  const missing = new Map<number, number[]>();
  for (const [space, s] of match.spaces.entries()) {
    if (s.kind === "shrine" && s.owner !== seat) missing.set(s.side, [...(missing.get(s.side) ?? []), space]);
  }
  return [...missing.values()].filter((spaces) => spaces.length === 1).flat();
}
