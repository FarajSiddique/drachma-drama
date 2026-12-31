import { living, shrineAt, shrinesOf, worth, type MatchState } from "../../shared/board/match.ts";
import { shrineWorth } from "../../shared/board/spaces.ts";
import type { Seat } from "../../shared/heroes.ts";

/** One player's part of the final count. Times are shares of the whole count. */
export interface Tally {
  seat: Seat;
  from: number;
  to: number;
  /** Counted first, as soon as their part starts. */
  money: number;
  /** Then each shrine, as it lights up. */
  shrines: readonly { space: number; worth: number; at: number }[];
  total: number;
}

/** Everyone still in the match, from last place to first. */
export function finalCount(match: MatchState, standings: readonly Seat[]): Tally[] {
  const alive = living(match);
  const order = standings.filter((seat) => alive.includes(seat)).toReversed();
  return order.map((seat, i): Tally => {
    const share = 1 / order.length;
    const owned = shrinesOf(match, seat);
    return {
      seat,
      from: i * share,
      to: (i + 1) * share,
      money: match.players[seat].money,
      shrines: owned.map((space, n) => ({
        space,
        worth: shrineWorth(shrineAt(match, space)),
        // the last fifth is for reading the total
        at: (i + 0.2 + (0.6 * n) / Math.max(1, owned.length - 1)) * share,
      })),
      total: worth(match, seat),
    };
  });
}

/** What a player's total has reached at this point of the count. */
export const countedBy = ({ money, shrines, from }: Tally, u: number): number =>
  u < from ? 0 : shrines.reduce((sum, s) => sum + (u >= s.at ? s.worth : 0), money);
