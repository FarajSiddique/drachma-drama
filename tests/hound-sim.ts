/**
 * Plays many minigame rounds with four bots, to check the numbers in hound/tuning.ts.
 * Run with `npm run sim:hound`, or `npm run sim:hound -- 200` for a different number of rounds.
 * A second number changes the seed, so several can run side by side: `npm run sim:hound -- 2000 8`.
 */
import { SEATS, type Seat } from "../src/shared/heroes.ts";
import { houndRules } from "../src/shared/minigames/hound/rules.ts";
import { TICK_RATE } from "../src/shared/minigames/minigame.ts";
import { botInputs, seeded } from "./shared/play.ts";

const rounds = Number(process.argv[2] ?? 1000);
const random = seeded(Number(process.argv[3] ?? 7));

interface Result {
  seconds: number;
  firstOut: number;
  timeUp: boolean;
  winner: Seat | undefined;
  falls: number;
  shoves: number;
}

function playRound(): Result {
  const state = houndRules.create(random);
  const outs: number[] = [];
  let [falls, shoves] = [0, 0];
  while (!houndRules.over(state)) {
    const before = state.fighters.map((f) => ({ doing: f.doing.kind, shovableFrom: f.shovableFrom }));
    houndRules.step(state, botInputs(houndRules, state, random), random);
    for (const [i, was] of before.entries()) {
      const now = state.fighters[i];
      if (!now) continue;
      if (now.shovableFrom > was.shovableFrom) shoves++;
      if (now.doing.kind === was.doing) continue;
      if (now.doing.kind === "fall") falls++;
      if (now.doing.kind === "out") outs.push(state.tick / TICK_RATE);
    }
  }
  return {
    seconds: state.tick / TICK_RATE,
    firstOut: outs[0] ?? houndRules.duration,
    timeUp: outs.length < SEATS.length - 1,
    winner: houndRules.results(state, random)[0]?.seat,
    falls,
    shoves,
  };
}

const results = Array.from({ length: rounds }, playRound);
const mean = (score: (r: Result) => number): string =>
  (results.reduce((sum, r) => sum + score(r), 0) / rounds).toFixed(1);
const share = (test: (r: Result) => boolean): string => `${mean((r) => (test(r) ? 100 : 0))}%`;
const rows: [string, string][] = [
  ["Length in seconds", mean((r) => r.seconds)],
  ["First hero out after", mean((r) => r.firstOut)],
  ["Rounds that run out of time", share((r) => r.timeUp)],
  ["Per round: shoves", mean((r) => r.shoves)],
  ["  falls", mean((r) => r.falls)],
  ["Wins by seat", SEATS.map((s) => share((r) => r.winner === s)).join("  ")],
];
process.stdout.write(`${rounds} bot rounds\n\n`);
for (const [label, value] of rows) process.stdout.write(`${label.padEnd(30)}${value}\n`);
