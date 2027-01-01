import type { BoardId } from "../boards/boards.ts";
import { SEATS, type Seat } from "../heroes.ts";
import type { MinigameId } from "../minigames/minigame.ts";
import { netWorth, type Shrine, type Space } from "./spaces.ts";

export const FATE_IDS = ["lose", "gain", "tithe", "swap", "carry"] as const;
export type FateId = (typeof FATE_IDS)[number];

export const BOON_IDS = ["gold", "swift", "wrath", "ward"] as const;
export type BoonId = (typeof BOON_IDS)[number];
/** Gold is spent the moment it is chosen. The others are kept until used, one of each at most. */
export type HeldBoon = Exclude<BoonId, "gold">;

/** The whole board game as plain data, so a room can save it after every action. Only `applyEvent` changes it. */
export interface MatchState {
  readonly board: BoardId;
  readonly round: number;
  /** Goes first in round 1. The start moves along one seat each round. */
  readonly starter: Seat;
  readonly turn: Seat;
  readonly phase: Phase;
  readonly players: readonly [Player, Player, Player, Player];
  readonly spaces: readonly Space[];
  /** Eliminated players, first out first. A shade cannot win, own or trade, but still plays minigames. */
  readonly shades: readonly Seat[];
  /** Every minigame finished so far, in order. */
  readonly played: readonly MinigameId[];
}

export interface Player {
  readonly money: number;
  readonly at: number;
  readonly boons: readonly HeldBoon[];
  /** The round they went out, or null while they are in. */
  readonly outIn: number | null;
}

/** What the match is waiting for. `actor` says whose choice it is. */
export type Phase =
  /** `offered` once this turn's one trade offer has been made, whatever came of it. */
  | { readonly kind: "roll"; readonly offered: boolean }
  /** `trade.to` has to answer. It comes from the player whose turn it is, or from their rival if it is a counter. */
  | { readonly kind: "trade"; readonly trade: Trade }
  | { readonly kind: "buy"; readonly space: number }
  | { readonly kind: "raise"; readonly space: number }
  | { readonly kind: "toll"; readonly space: number; readonly owner: Seat; readonly amount: number }
  | { readonly kind: "rob" }
  | { readonly kind: "boon"; readonly offer: readonly BoonId[] }
  /** The money is already gone. Shrines must cover `amount`, for the creditor or the bank (null). */
  | { readonly kind: "debt"; readonly creditor: Seat | null; readonly amount: number }
  | { readonly kind: "minigame"; readonly id: MinigameId }
  /** A shade won the minigame and picks which rival gets the prize. */
  | { readonly kind: "gift"; readonly shade: Seat; readonly amount: number }
  /** Everyone from first place to last, and whether the rounds ran out or only one player was left. */
  | { readonly kind: "over"; readonly standings: readonly Seat[]; readonly by: "rounds" | "elimination" };

/** An offer from one player to another. `give` is what `from` hands over, and `take` is what they want for it. */
export interface Trade {
  readonly from: Seat;
  readonly to: Seat;
  readonly give: TradeSide;
  readonly take: TradeSide;
}
export interface TradeSide {
  readonly spaces: readonly number[];
  readonly money: number;
}

/** The seat that has to act, or null while a minigame runs and once the match is over. */
export function actor({ phase, turn }: MatchState): Seat | null {
  if (phase.kind === "minigame" || phase.kind === "over") return null;
  if (phase.kind === "trade") return phase.trade.to;
  return phase.kind === "gift" ? phase.shade : turn;
}

export const living = (match: MatchState): Seat[] => SEATS.filter((s) => !match.shades.includes(s));

export const rivals = (match: MatchState, seat: Seat): Seat[] => living(match).filter((s) => s !== seat);

export const worth = (match: MatchState, seat: Seat): number => netWorth(seat, match.players[seat].money, match.spaces);

export function shrineAt(match: MatchState, space: number): Shrine {
  const found = match.spaces[space];
  if (found?.kind !== "shrine") throw new Error(`Space ${space} is not a shrine`);
  return found;
}

/** Space numbers of the shrines a player owns. */
export const shrinesOf = (match: MatchState, seat: Seat): number[] =>
  match.spaces.flatMap((s, i) => (s.kind === "shrine" && s.owner === seat ? [i] : []));

/** Rivals with something to steal. */
export const robbable = (match: MatchState): Seat[] =>
  rivals(match, match.turn).filter((s) => match.players[s].money > 0);
