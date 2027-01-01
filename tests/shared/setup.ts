import type { Action } from "../../src/shared/board/actions.ts";
import type { Random } from "../../src/shared/board/chance.ts";
import type { MatchState, Player } from "../../src/shared/board/match.ts";
import { createMatch, play, type Played } from "../../src/shared/board/rules.ts";
import type { Seat } from "../../src/shared/heroes.ts";

/** Gives these numbers in order, and fails the test if the rules ask for more. */
export function script(...values: number[]): Random {
  const left = [...values];
  return () => {
    const next = left.shift();
    if (next === undefined) throw new Error("The rules asked for more randomness than expected");
    return next;
  };
}
export const face = (n: number): number => (n - 0.5) / 6;
export const dice = (...faces: number[]): Random => script(...faces.map(face));
export const nothing = script();

interface Setup extends Partial<Omit<MatchState, "players" | "spaces">> {
  players?: Partial<Record<Seat, Partial<Player>>>;
  /** Space number to owner, and level if it is a temple. */
  owned?: Record<number, Seat | [Seat, 2]>;
}
/** Seat 0 starts and is about to roll. Everyone has 400. */
export function setup({ players = {}, owned = {}, ...rest }: Setup = {}): MatchState {
  const match = createMatch("styx", script(0));
  const player = (s: Seat): Player => ({ ...match.players[s], ...players[s] });
  const spaces = match.spaces.map((space, i) => {
    const by = owned[i];
    if (space.kind !== "shrine" || by === undefined) return space;
    return Array.isArray(by) ? { ...space, owner: by[0], level: by[1] } : { ...space, owner: by };
  });
  return { ...match, ...rest, players: [player(0), player(1), player(2), player(3)], spaces };
}

export function act(match: MatchState, action: Action, random: Random = nothing, seat: Seat = match.turn): Played {
  const played = play(match, seat, action, random);
  if (!played) throw new Error(`Refused ${JSON.stringify(action)}`);
  return played;
}
export const money = (match: MatchState): number[] => match.players.map((p) => p.money);
export const owner = (match: MatchState, space: number): [Seat | null, 1 | 2] | undefined => {
  const s = match.spaces[space];
  return s?.kind === "shrine" ? [s.owner, s.level] : undefined;
};
