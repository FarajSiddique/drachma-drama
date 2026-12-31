import type { BoardId } from "../boards/boards.ts";
import type { Seat } from "../heroes.ts";
import type { MinigameId } from "../minigames/minigame.ts";
import type { Space } from "./spaces.ts";

/** The whole board game as plain data, so a room can save it after every action. */
export interface MatchState {
  board: BoardId;
  round: number;
  turn: Seat;
  phase: Phase;
  players: readonly [Player, Player, Player, Player];
  spaces: Space[];
  /** Minigames already seen. None repeats within a match. */
  played: MinigameId[];
}

export interface Player {
  money: number;
  at: number;
  /** Eliminated. A shade cannot win or trade, but still plays minigames. */
  shade: boolean;
}

/** What the match is waiting for. */
export type Phase =
  | { kind: "roll" }
  | { kind: "buy"; space: number }
  | { kind: "raise"; space: number }
  /** The debtor picks which shrines to hand over. */
  | { kind: "debt"; debtor: Seat; creditor: Seat | null; amount: number }
  | { kind: "trade"; trade: Trade }
  | { kind: "minigame"; id: MinigameId }
  /** A shade won the minigame and picks which rival gets the prize. */
  | { kind: "gift"; shade: Seat; amount: number }
  | { kind: "over"; winner: Seat };

/** Both sides can hold shrines (by space number) and money. */
export interface Trade {
  from: Seat;
  to: Seat;
  give: TradeSide;
  take: TradeSide;
}
export interface TradeSide {
  spaces: number[];
  money: number;
}
