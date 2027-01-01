import { applyEvent, type MatchEvent } from "./events.ts";
import { living, shrinesOf, type MatchState, type Trade, type TradeSide } from "./match.ts";
import { ECONOMY } from "./economy.ts";

/** Whether both players are in and have what they would give. The room also checks that the rival is really there. */
export function tradeFits(match: MatchState, { from, to, give, take }: Trade): boolean {
  const alive = living(match);
  if (from === to || !alive.includes(from) || !alive.includes(to)) return false;
  const something = [give, take].some((side) => side.spaces.length > 0 || side.money > 0);
  return something && has(match, from, give) && has(match, to, take);
}

function has(match: MatchState, seat: Trade["from"], { spaces, money }: TradeSide): boolean {
  const owned = shrinesOf(match, seat);
  const theirs = new Set(spaces).size === spaces.length && spaces.every((s) => owned.includes(s));
  return theirs && money % ECONOMY.tradeStep === 0 && money <= match.players[seat].money;
}

/** The same trade as the other player would write it. */
export const turned = ({ from, to, give, take }: Trade): Trade => ({ from: to, to: from, give: take, take: give });

/** Money on both sides is settled as one payment. */
export function tradeEvents({ from, to, give, take }: Trade): MatchEvent[] {
  const events: MatchEvent[] = [
    ...give.spaces.map((space) => ({ kind: "handedOver", space, from, to }) as const),
    ...take.spaces.map((space) => ({ kind: "handedOver", space, from: to, to: from }) as const),
  ];
  const owed = give.money - take.money;
  if (owed > 0) events.push({ kind: "paid", from, to, amount: owed, why: "trade" });
  if (owed < 0) events.push({ kind: "paid", from: to, to: from, amount: -owed, why: "trade" });
  return events;
}

/** The match as it would be if the rival said yes. */
export const afterTrade = (match: MatchState, trade: Trade): MatchState => tradeEvents(trade).reduce(applyEvent, match);
