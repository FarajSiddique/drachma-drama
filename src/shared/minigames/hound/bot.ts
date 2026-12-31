import type { Random } from "../../board/chance.ts";
import { SEATS, type Seat } from "../../heroes.ts";
import { ticks, type Input } from "../minigame.ts";
import { covers, distance, edge, isOut, isUntouchable, type Fighter, type HoundState, type Spot } from "./state.ts";
import { HOUND } from "./tuning.ts";

const { arena, bot } = HOUND;
const DIRECTIONS = 12;
/** How far ahead a bot looks in each direction. */
const STEPS = [1.3, 3];

/**
 * Steps out of danger, and otherwise now and then goes for whoever is closest. It treats players and bots alike.
 * It only reads the state, so it can take over from a player on any tick.
 */
export function botInput(state: HoundState, seat: Seat, random: Random): Input {
  const me = state.fighters[seat];
  // At random moments. Taking turns by seat made the last seat win 2 points less often than the others.
  if (random() * ticks(bot.thinkEvery) >= 1) return { ...me.heading, dash: false, strike: false };
  const risk = riskFor(state, seat);
  const here = risk(me);
  return (here < 3 ? attackInput(state, seat, risk, random) : null) ?? escapeInput(me, here, risk, random);
}

type Risk = (spot: Spot) => number;

/** How bad it is to stand somewhere. Over 5 means something is about to hit it. */
function riskFor(state: HoundState, seat: Seat): Risk {
  const threats = state.attacks.filter((a) => !a.missedBy.includes(seat));
  const others = SEATS.filter((s) => s !== seat && !isOut(state.fighters[s])).map((s) => state.fighters[s]);
  const best = { x: 0, z: arena.middle + 1 };
  return (spot) => {
    const attacks = threats.filter((a) => covers(a, spot, 0.75)).length * 6;
    const brink = Math.max(0, edge(spot) - 0.82) * 28;
    const crowd = others.reduce((sum, o) => sum + Math.max(0, 1.7 - distance(o, spot)) * 0.5, 0);
    return attacks + brink + crowd + distance(spot, best) * 0.045;
  };
}

const ahead = (from: Spot, x: number, y: number, by: number): Spot => ({ x: from.x + x * by, z: from.z + y * by });

function escapeInput(me: Fighter, here: number, risk: Risk, random: Random): Input {
  let best = { x: 0, y: 0 };
  // Standing still is fine unless somewhere is clearly better.
  let lowest = here - 0.12;
  const turn = random();
  for (let i = 0; i < DIRECTIONS; i++) {
    const angle = ((i + turn) / DIRECTIONS) * 2 * Math.PI;
    const [x, y] = [Math.sin(angle), Math.cos(angle)];
    for (const by of STEPS) {
      const there = risk(ahead(me, x, y, by)) + by * 0.09;
      if (there >= lowest) continue;
      lowest = there;
      best = { x, y };
    }
  }
  const moving = best.x !== 0 || best.y !== 0;
  return { ...best, dash: moving && here > 5 && random() < bot.dash, strike: false };
}

/** Null when nobody is worth going for right now. */
function attackInput(state: HoundState, seat: Seat, risk: Risk, random: Random): Input | null {
  const me = state.fighters[seat];
  const [foe] = SEATS.filter((s) => s !== seat && !isUntouchable(state.fighters[s], state.tick))
    .map((s) => state.fighters[s])
    .toSorted((a, b) => distance(me, a) - distance(me, b));
  if (!foe) return null;
  const d = Math.max(distance(me, foe), 0.001);
  const [x, y] = [(foe.x - me.x) / d, (foe.z - me.z) / d];
  if (d < 2.1 && random() < bot.strike) return { x, y, dash: false, strike: true };
  if (d < 6 && random() < bot.chase && risk(ahead(me, x, y, 1.5)) < 2) return { x, y, dash: false, strike: false };
  return null;
}
