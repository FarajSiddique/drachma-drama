import { SEATS, type Seat } from "../heroes.ts";
import type { MinigameId } from "../minigames/minigame.ts";
import {
  shrineAt,
  type BoonId,
  type FateId,
  type HeldBoon,
  type MatchState,
  type Phase,
  type Player,
} from "./match.ts";
import { SPACE_COUNT, type Shrine } from "./spaces.ts";

export type PaidFor =
  "gate" | "shrine" | "temple" | "toll" | "duel" | "thief" | "fate" | "boon" | "minigame" | "gift" | "trade";

/**
 * Everything that can happen in a match, in the order it happens. A client plays these as animation, calling
 * `applyEvent` as each one lands, so what it shows always ends up matching the server.
 */
export type MatchEvent =
  | { kind: "turn"; round: number; seat: Seat }
  /** `bonus` is extra spaces from a boon. */
  | { kind: "rolled"; seat: Seat; dice: [number, number]; bonus: number }
  /** Walks past the gate when it goes over the last space. The payment follows as its own event. */
  | { kind: "moved"; seat: Seat; from: number; steps: number }
  | { kind: "swapped"; seat: Seat; with: Seat }
  /** Null is the bank. `amount` is never 0. */
  | { kind: "paid"; from: Seat | null; to: Seat | null; amount: number; why: PaidFor }
  | { kind: "claimed"; seat: Seat; space: number }
  | { kind: "raised"; seat: Seat; space: number }
  /** To the bank (null), a shrine becomes unclaimed again and loses its temple. */
  | { kind: "handedOver"; space: number; from: Seat; to: Seat | null }
  | { kind: "fate"; seat: Seat; card: FateId }
  | { kind: "boonGained"; seat: Seat; boon: BoonId }
  | { kind: "boonUsed"; seat: Seat; boon: HeldBoon }
  /** Pairs are the challenger's die, then the owner's. Every pair before the last was a tie, counting `bonus`. */
  | {
      kind: "duel";
      challenger: Seat;
      owner: Seat;
      rolls: [number, number][];
      bonus: [number, number];
      winner: Seat;
    }
  | { kind: "eliminated"; seat: Seat; by: Seat | null }
  | { kind: "minigameEnded"; id: MinigameId; ranking: readonly Seat[] }
  /** Always the last event of an action: what the match needs next, or that it is over. */
  | { kind: "waiting"; phase: Phase };

/** The only way a match changes, on the server and on every screen. */
export function applyEvent(match: MatchState, event: MatchEvent): MatchState {
  switch (event.kind) {
    case "turn":
      return { ...match, round: event.round, turn: event.seat };
    case "moved":
      return withPlayer(match, event.seat, { at: (event.from + event.steps) % SPACE_COUNT });
    case "swapped": {
      const [a, b] = [match.players[event.seat].at, match.players[event.with].at];
      return withPlayer(withPlayer(match, event.seat, { at: b }), event.with, { at: a });
    }
    case "paid":
      return addMoney(addMoney(match, event.from, -event.amount), event.to, event.amount);
    case "claimed":
      return withShrine(match, event.space, { owner: event.seat });
    case "raised":
      return withShrine(match, event.space, { level: 2 });
    case "handedOver":
      return withShrine(match, event.space, event.to === null ? { owner: null, level: 1 } : { owner: event.to });
    case "boonGained":
    case "boonUsed":
      return withPlayer(match, event.seat, { boons: boonsAfter(match.players[event.seat].boons, event) });
    case "eliminated":
      return {
        ...withPlayer(match, event.seat, { boons: [], outIn: match.round }),
        shades: [...match.shades, event.seat],
      };
    case "minigameEnded":
      return { ...match, played: [...match.played, event.id] };
    case "waiting":
      return { ...match, phase: event.phase };
    default:
      return unchanged(match, event);
  }
}

/** For events that only show what happened. A new kind of event is a type error here until `applyEvent` handles it. */
const unchanged = (match: MatchState, _: Extract<MatchEvent, { kind: "rolled" | "fate" | "duel" }>): MatchState =>
  match;

function boonsAfter(
  held: readonly HeldBoon[],
  { kind, boon }: Extract<MatchEvent, { kind: "boonGained" | "boonUsed" }>,
): readonly HeldBoon[] {
  if (boon === "gold") return held;
  return kind === "boonGained" ? [...held, boon] : held.filter((b) => b !== boon);
}

function addMoney(match: MatchState, seat: Seat | null, amount: number): MatchState {
  return seat === null ? match : withPlayer(match, seat, { money: match.players[seat].money + amount });
}

function withPlayer(match: MatchState, seat: Seat, change: Partial<Player>): MatchState {
  const [a, b, c, d] = SEATS;
  const next = (s: Seat): Player => (s === seat ? { ...match.players[s], ...change } : match.players[s]);
  return { ...match, players: [next(a), next(b), next(c), next(d)] };
}

function withShrine(match: MatchState, space: number, change: Partial<Shrine>): MatchState {
  return { ...match, spaces: match.spaces.with(space, { ...shrineAt(match, space), ...change }) };
}
