/**
 * Plays many matches with four bots and random minigame results, to check the numbers in economy.ts.
 * Run with `npm run sim`, or `npm run sim -- 5000` for a different number of matches.
 */
import type { MatchEvent } from "../src/shared/board/events.ts";
import { ECONOMY } from "../src/shared/board/economy.ts";
import type { MatchState } from "../src/shared/board/match.ts";
import { SEATS, type Seat } from "../src/shared/heroes.ts";
import { playBots, seeded } from "./shared/play.ts";

interface Result {
  /** Round of each elimination, in order. */
  outs: number[];
  winner: Seat | undefined;
  tolls: number[];
  events: MatchEvent[];
  end: MatchState;
}

const matches = Number(process.argv[2] ?? 20_000);
const random = seeded(7);
const results = Array.from({ length: matches }, () => summarize(playBots(random)));

function summarize({ end, steps }: ReturnType<typeof playBots>): Result {
  const events = steps.flat();
  const outs: number[] = [];
  const tolls: number[] = [];
  let round = 1;
  for (const e of events) {
    if (e.kind === "turn") round = e.round;
    if (e.kind === "eliminated") outs.push(round);
    if (e.kind === "waiting" && e.phase.kind === "toll") tolls.push(e.phase.amount);
  }
  return { outs, winner: end.phase.kind === "over" ? end.phase.standings[0] : undefined, tolls, events, end };
}

const mean = (score: (r: Result) => number): number => results.reduce((sum, r) => sum + score(r), 0) / matches;
const share = (test: (r: Result) => boolean): string => `${(100 * mean((r) => (test(r) ? 1 : 0))).toFixed(1)}%`;
const count = (test: (e: MatchEvent) => boolean): string => mean((r) => r.events.filter(test).length).toFixed(2);
function middle(values: number[], at = 0.5): string {
  const sorted = values.toSorted((a, b) => a - b);
  return String(sorted[Math.floor(sorted.length * at)] ?? "none");
}

const allTolls = results.flatMap((r) => r.tolls);
const outBy = (round: number) => (r: Result) => r.outs.some((o) => o <= round);
const rows: [string, string][] = [
  ["Matches with an elimination", share((r) => r.outs.length > 0)],
  ["  someone out by round 3", share(outBy(3))],
  ["  someone out by round 5", share(outBy(5))],
  ["  usual round of the first", middle(results.flatMap((r) => r.outs.slice(0, 1)))],
  ["Matches that end early", share((r) => r.outs.length === SEATS.length - 1)],
  ["Wins by seat", SEATS.map((s) => share((r) => r.winner === s)).join("  ")],
  ["Wins by turn order, first to last", SEATS.map((n) => share((r) => seatOrder(r) === n)).join("  ")],
  ["Toll, middle and top tenth", `${middle(allTolls)}, ${middle(allTolls, 0.9)}`],
  ["Per match: tolls owed", mean((r) => r.tolls.length).toFixed(2)],
  ["  duels", count((e) => e.kind === "duel")],
  ["  tolls warded off", count((e) => e.kind === "boonUsed" && e.boon === "ward")],
  ["  debts that needed a choice", count((e) => e.kind === "waiting" && e.phase.kind === "debt")],
  ["  temples raised", count((e) => e.kind === "raised")],
  ["  trades offered", count((e) => e.kind === "waiting" && e.phase.kind === "trade")],
  ["  trades made", mean((r) => madeTrades(r.events)).toFixed(2)],
  ["  minigames", count((e) => e.kind === "minigameEnded")],
];

function isHandover(e: MatchEvent | undefined): boolean {
  return e?.kind === "handedOver" || (e?.kind === "paid" && e.why === "trade");
}
/** Each one hands over the shrine that completes a set, and then goes back to the roll. */
function madeTrades(events: readonly MatchEvent[]): number {
  return events.filter((e, i) => e.kind === "waiting" && e.phase.kind === "roll" && isHandover(events[i - 1])).length;
}

/** How many places after the starting player the winner sits. */
function seatOrder({ winner, end }: Result): number | undefined {
  return winner === undefined ? undefined : (winner - end.starter + SEATS.length) % SEATS.length;
}

const width = Math.max(...rows.map(([label]) => label.length)) + 2;
process.stdout.write(`${matches} bot matches, tolls growing ${ECONOMY.tollGrowth * 100}% a round\n\n`);
for (const [label, value] of rows) process.stdout.write(`${label.padEnd(width)}${value}\n`);
