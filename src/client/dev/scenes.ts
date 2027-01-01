import type { MatchEvent } from "../../shared/board/events.ts";
import type { MatchState } from "../../shared/board/match.ts";
import { SAMPLES } from "./samples.ts";

interface Scene {
  match: MatchState;
  events: readonly MatchEvent[];
}

export const SCENE_NAMES = [
  "roll",
  "gate",
  "claim",
  "raise",
  "toll",
  "duel",
  "tied duel",
  "theft",
  "lose",
  "tithe",
  "swap",
  "boon",
  "debt",
  "bank",
  "out",
  "to minigame",
  "from minigame",
  "gift",
  "count",
  "last one left",
] as const;
export type SceneName = (typeof SCENE_NAMES)[number];

// in "middle" the heroes are on spaces 21, 8, 13 and 3, and it is the first one's turn
const { middle, shades } = SAMPLES;
const landed = (at: number): MatchState => {
  const [first, ...others] = middle.players;
  return { ...middle, players: [{ ...first, at }, ...others] };
};
const scene = (match: MatchState, ...events: MatchEvent[]): Scene => ({ match, events });
const next: MatchEvent = { kind: "turn", round: 1, seat: 1 };

/** Every kind of event, set up to be watched on its own. */
export const SCENES: Record<SceneName, Scene> = {
  roll: scene(
    middle,
    { kind: "boonUsed", seat: 0, boon: "swift" },
    { kind: "rolled", seat: 0, dice: [5, 2], bonus: 3 },
    { kind: "moved", seat: 0, from: 21, steps: 10 },
    { kind: "paid", from: null, to: 0, amount: 50, why: "gate" },
    next,
  ),
  gate: scene(
    landed(20),
    { kind: "moved", seat: 0, from: 20, steps: 4 },
    { kind: "paid", from: null, to: 0, amount: 50, why: "gate" },
    next,
  ),
  claim: scene(
    landed(8),
    { kind: "paid", from: 0, to: null, amount: 110, why: "shrine" },
    { kind: "claimed", seat: 0, space: 8 },
    next,
  ),
  raise: scene(
    landed(14),
    { kind: "paid", from: 0, to: null, amount: 110, why: "temple" },
    { kind: "raised", seat: 0, space: 14 },
    next,
  ),
  toll: scene(landed(10), { kind: "paid", from: 0, to: 2, amount: 90, why: "toll" }, next),
  duel: scene(
    landed(10),
    { kind: "duel", challenger: 0, owner: 2, rolls: [[3, 5]], bonus: [0, 0], winner: 2 },
    { kind: "paid", from: 0, to: 2, amount: 180, why: "duel" },
    next,
  ),
  "tied duel": scene(
    landed(2),
    {
      kind: "duel",
      challenger: 0,
      owner: 1,
      rolls: [
        [4, 6],
        [6, 1],
      ],
      bonus: [2, 0],
      winner: 0,
    },
    next,
  ),
  theft: scene(landed(12), { kind: "paid", from: 3, to: 0, amount: 60, why: "thief" }, next),
  lose: scene(
    landed(9),
    { kind: "fate", seat: 0, card: "lose" },
    { kind: "paid", from: 0, to: null, amount: 50, why: "fate" },
    next,
  ),
  tithe: scene(
    landed(15),
    { kind: "fate", seat: 0, card: "tithe" },
    { kind: "paid", from: 1, to: 0, amount: 25, why: "fate" },
    { kind: "paid", from: 2, to: 0, amount: 25, why: "fate" },
    { kind: "paid", from: 3, to: 0, amount: 25, why: "fate" },
    next,
  ),
  swap: scene(landed(3), { kind: "fate", seat: 0, card: "swap" }, { kind: "swapped", seat: 0, with: 2 }, next),
  boon: scene(
    landed(5),
    { kind: "boonGained", seat: 0, boon: "gold" },
    { kind: "paid", from: null, to: 0, amount: 90, why: "boon" },
    next,
  ),
  debt: scene(
    landed(16),
    { kind: "paid", from: 0, to: 3, amount: 200, why: "toll" },
    { kind: "handedOver", space: 14, from: 0, to: 3 },
    { kind: "handedOver", space: 20, from: 0, to: 3 },
    next,
  ),
  bank: scene(landed(9), { kind: "handedOver", space: 20, from: 0, to: null }, next),
  out: scene(
    landed(16),
    { kind: "handedOver", space: 20, from: 0, to: 3 },
    { kind: "eliminated", seat: 0, by: 3 },
    next,
  ),
  "to minigame": scene(landed(6), { kind: "waiting", phase: { kind: "minigame", id: "hound" } }),
  "from minigame": scene(
    { ...landed(6), phase: { kind: "minigame", id: "hound" } },
    { kind: "minigameEnded", id: "hound", ranking: [2, 0, 3, 1] },
    { kind: "paid", from: null, to: 3, amount: 25, why: "minigame" },
    { kind: "paid", from: null, to: 0, amount: 50, why: "minigame" },
    { kind: "paid", from: null, to: 2, amount: 100, why: "minigame" },
    next,
  ),
  gift: scene(
    { ...shades, phase: { kind: "gift", shade: 3, amount: 100 } },
    { kind: "paid", from: null, to: 0, amount: 100, why: "gift" },
    { kind: "turn", round: 2, seat: 0 },
  ),
  count: scene(middle, { kind: "waiting", phase: { kind: "over", standings: [2, 0, 3, 1], by: "rounds" } }),
  "last one left": scene(
    { ...shades, shades: [3, 2, 0] },
    { kind: "waiting", phase: { kind: "over", standings: [1, 0, 2, 3], by: "elimination" } },
  ),
};
