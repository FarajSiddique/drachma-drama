import type { MatchState, Player } from "../../shared/board/match.ts";
import { createMatch } from "../../shared/board/rules.ts";
import { SEATS, type Seat } from "../../shared/heroes.ts";
import { item } from "../scene/math.ts";

type Owned = readonly [space: number, owner: Seat, level: 1 | 2];
type Four<X> = readonly [X, X, X, X];

const start: MatchState = createMatch("styx", () => 0);

const player = (space: number): Player => ({ money: 200, at: space, boons: [], outIn: null });

function sample(at: Four<number>, owned: readonly Owned[], rest: Partial<MatchState> = {}): MatchState {
  const [a, b, c, d] = at;
  return {
    ...start,
    players: [player(a), player(b), player(c), player(d)],
    spaces: start.spaces.map((space, i) => {
      const found = owned.find(([where]) => where === i);
      return space.kind === "shrine" && found ? { ...space, owner: found[1], level: found[2] } : space;
    }),
    ...rest,
  };
}

const MIDDLE: Owned[] = [
  [1, 1, 2],
  [2, 1, 1],
  [7, 3, 1],
  [10, 2, 2],
  [14, 0, 1],
  [16, 3, 2],
  [19, 2, 1],
  [20, 0, 2],
];
const ALL = start.spaces.flatMap((space, i): Owned[] => (space.kind === "shrine" ? [[i, item(SEATS, i % 4), 2]] : []));

export const SAMPLE_NAMES = ["start", "middle", "temples", "crowd", "shades"] as const;
export type SampleName = (typeof SAMPLE_NAMES)[number];
export const SAMPLES: Record<SampleName, MatchState> = {
  start,
  middle: sample([21, 8, 13, 3], MIDDLE),
  temples: sample([21, 8, 13, 3], ALL, { turn: 2 }),
  crowd: sample([15, 15, 15, 15], MIDDLE, { turn: 1 }),
  shades: sample([21, 8, 13, 3], MIDDLE.slice(0, 5), { shades: [3, 2], turn: 1 }),
};
