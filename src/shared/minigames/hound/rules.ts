import { shuffle, type Random } from "../../board/chance.ts";
import { SEATS, type Seat } from "../../heroes.ts";
import { TICK_RATE, ticks, type MinigameRules } from "../minigame.ts";
import { burnAll, launch } from "./attacks.ts";
import { botInput } from "./bot.ts";
import { act, createFighter, holdAtEdge, landStrikes, move, pushApart } from "./fighters.ts";
import { isOut, type HoundEvent, type HoundPlace, type HoundState } from "./state.ts";
import { HOUND } from "./tuning.ts";

const LAST_TICK = ticks(HOUND.duration);

const over = ({ tick, fighters }: HoundState): boolean =>
  tick >= LAST_TICK || fighters.filter((f) => !isOut(f)).length < 2;

/** The tick a hero went out, or a later one than any for those still in. */
function lasted({ fighters }: HoundState, seat: Seat): number {
  const { doing } = fighters[seat];
  return doing.kind === "out" ? doing.at : LAST_TICK + 1;
}

/** A fall costs its heart on coming back, so one that time cut short still has to count. */
const heartsLeft = ({ fighters }: HoundState, seat: Seat): number =>
  fighters[seat].hearts - (fighters[seat].doing.kind === "fall" ? 1 : 0);

/** Above 0 if `a` did better than `b`, and 0 if they are level. */
function ahead(state: HoundState, a: Seat, b: Seat): number {
  const longer = lasted(state, a) - lasted(state, b);
  return longer === 0 ? heartsLeft(state, a) - heartsLeft(state, b) : longer;
}

function place(random: Random): HoundState["fighters"] {
  // The outer two are closer to the edge, so who gets them is random.
  const [a = 0, b = 0, c = 0, d = 0] = shuffle([-5.1, -1.7, 1.7, 5.1], random);
  return [createFighter(a), createFighter(b), createFighter(c), createFighter(d)];
}

/** Survive the three-headed hound: dodge its fire and falling rock, and shove rivals into both. */
export const houndRules: MinigameRules<HoundState, HoundEvent, HoundPlace> = {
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
    if (over(state)) return [];
    state.tick++;
    const { fighters, tick } = state;
    if (tick >= state.nextVolleyAt) launch(state, random);
    for (const seat of SEATS) act(fighters[seat], inputs[seat], tick);
    const events = landStrikes(fighters, tick);
    for (const f of fighters) move(f);
    pushApart(fighters);
    for (const seat of SEATS) if (holdAtEdge(fighters[seat], tick)) events.push({ kind: "fell", seat });
    events.push(...burnAll(state, random));
    for (const seat of SEATS) if (lasted(state, seat) === tick) events.push({ kind: "out", seat });
    return events;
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
  /** Whoever lasted longest, then whoever has more hearts left. Shuffling before a stable sort settles ties. */
  results(state, random) {
    const order = shuffle(SEATS, random).toSorted((a, b) => ahead(state, b, a));
    return order.map((seat) => ({
      seat,
      tied: SEATS.some((s) => s !== seat && ahead(state, s, seat) === 0),
      hearts: heartsLeft(state, seat),
      seconds: Math.min(lasted(state, seat), state.tick) / TICK_RATE,
    }));
  },
};
