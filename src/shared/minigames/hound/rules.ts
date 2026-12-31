import { shuffle, type Random } from "../../board/chance.ts";
import { SEATS, type Seat } from "../../heroes.ts";
import { ticks, type MinigameRules } from "../minigame.ts";
import { burnAll, launch } from "./attacks.ts";
import { botInput } from "./bot.ts";
import { act, createFighter, holdAtEdge, landStrikes, move, pushApart } from "./fighters.ts";
import { isOut, type HoundState } from "./state.ts";
import { HOUND } from "./tuning.ts";

const LAST_TICK = ticks(HOUND.duration);

const over = ({ tick, fighters }: HoundState): boolean =>
  tick >= LAST_TICK || fighters.filter((f) => !isOut(f)).length < 2;

/** The tick a hero went out, or a later one than any for those still in. */
function lasted({ fighters }: HoundState, seat: Seat): number {
  const { doing } = fighters[seat];
  return doing.kind === "out" ? doing.at : LAST_TICK + 1;
}

function place(random: Random): HoundState["fighters"] {
  // The outer two are closer to the edge, so who gets them is random.
  const [a = 0, b = 0, c = 0, d = 0] = shuffle([-5.1, -1.7, 1.7, 5.1], random);
  return [createFighter(a), createFighter(b), createFighter(c), createFighter(d)];
}

/** Survive the three-headed hound: dodge its fire and falling rock, and shove rivals into both. */
export const houndRules: MinigameRules<HoundState> = {
  id: "hound",
  duration: HOUND.duration,
  create: (random) => ({
    tick: 0,
    fighters: place(random),
    attacks: [],
    volleys: 0,
    nextVolleyAt: ticks(HOUND.attack.first),
    nextAttackId: 1,
  }),
  /** Each stage finishes for all four heroes before the next begins, so no seat has the first move. */
  step(state, inputs, random) {
    if (over(state)) return;
    state.tick++;
    const { fighters, tick } = state;
    if (tick >= state.nextVolleyAt) launch(state, random);
    for (const seat of SEATS) act(fighters[seat], inputs[seat], tick);
    landStrikes(fighters, tick);
    for (const f of fighters) move(f);
    pushApart(fighters);
    for (const f of fighters) holdAtEdge(f, tick);
    burnAll(state, random);
  },
  predict(state, seat, input) {
    state.tick++;
    const f = state.fighters[seat];
    act(f, input, state.tick);
    move(f);
    holdAtEdge(f, state.tick);
  },
  bot: botInput,
  over,
  /** Whoever lasted longest, then whoever has more hearts left. Sorting keeps the order of ties, so each line only decides what the next one leaves level. */
  ranking: (state, random) =>
    shuffle(SEATS, random)
      .toSorted((a, b) => state.fighters[b].hearts - state.fighters[a].hearts)
      .toSorted((a, b) => lasted(state, b) - lasted(state, a)),
};
