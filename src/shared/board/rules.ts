import type { BoardId } from "../boards/boards.ts";
import { SEATS, type Seat } from "../heroes.ts";
import { PLAYABLE_MINIGAMES } from "../minigames/minigame.ts";
import type { Action } from "./actions.ts";
import { die, pick, shuffle, type Random } from "./chance.ts";
import { ECONOMY } from "./economy.ts";
import { applyEvent, type MatchEvent, type PaidFor } from "./events.ts";
import {
  actor,
  BOON_IDS,
  FATE_IDS,
  living,
  rivals,
  robbable,
  shrineAt,
  shrinesOf,
  worth,
  type MatchState,
  type Phase,
  type Player,
  type Trade,
} from "./match.ts";
import { createSpaces, shrineWorth, SPACE_COUNT, templeCost, toll } from "./spaces.ts";
import { tradeEvents, tradeFits } from "./trade.ts";

export interface Played {
  match: MatchState;
  events: MatchEvent[];
}

export function createMatch(board: BoardId, random: Random): MatchState {
  const player: Player = { money: ECONOMY.startMoney, at: 0, boons: [], outIn: null };
  const starter = pick(SEATS, random);
  return {
    board,
    round: 1,
    starter,
    turn: starter,
    phase: { kind: "roll", offered: false },
    players: [player, player, player, player],
    spaces: createSpaces(),
    shades: [],
    played: [],
  };
}

/** Plays one choice. Null means it is not allowed right now, and nothing changed. */
export function play(match: MatchState, seat: Seat, action: Action, random: Random): Played | null {
  if (actor(match) !== seat) return null;
  const step = new Step(match, random);
  return choose(step, action) ? step.result() : null;
}

/** The server calls this when a minigame ends. It is not an action, so a player cannot send it. Ties are already settled. */
export function finishMinigame(match: MatchState, ranking: readonly Seat[], random: Random): Played | null {
  const { phase } = match;
  if (phase.kind !== "minigame") return null;
  const step = new Step(match, random);
  step.emit({ kind: "minigameEnded", id: phase.id, ranking });
  // the winner's prize comes last, because screens show them in this order
  for (const [place, seat] of [...ranking.entries()].toReversed()) {
    if (!match.shades.includes(seat)) step.pay(null, seat, ECONOMY.minigamePrizes[place] ?? 0, "minigame");
  }
  const [first] = ranking;
  if (first !== undefined && match.shades.includes(first)) {
    step.wait({ kind: "gift", shade: first, amount: ECONOMY.minigamePrizes[0] });
  } else endTurn(step);
  return step.result();
}

/** Whether handing over these shrines settles the debt, with none given up needlessly. */
export function settlesDebt(match: MatchState, spaces: readonly number[]): boolean {
  if (match.phase.kind !== "debt") return false;
  const owned = shrinesOf(match, match.turn);
  if (new Set(spaces).size !== spaces.length || !spaces.every((s) => owned.includes(s))) return false;
  const { amount } = match.phase;
  return totalWorth(match, spaces) >= amount && !canKeepOne(match, spaces, amount);
}

/** One action being played. Every change goes through `emit`, so the events and the match cannot disagree. */
class Step {
  match: MatchState;
  private readonly events: MatchEvent[] = [];
  readonly random: Random;

  constructor(match: MatchState, random: Random) {
    this.match = match;
    this.random = random;
  }
  emit(event: MatchEvent): void {
    this.match = applyEvent(this.match, event);
    this.events.push(event);
  }
  pay(from: Seat | null, to: Seat | null, amount: number, why: PaidFor): void {
    if (amount > 0) this.emit({ kind: "paid", from, to, amount, why });
  }
  wait(phase: Phase): void {
    this.emit({ kind: "waiting", phase });
  }
  result(): Played {
    return { match: this.match, events: this.events };
  }
}

type In<K extends Phase["kind"]> = Extract<Phase, { kind: K }>;

/** False if the action does not fit what the match is waiting for. */
function choose(step: Step, action: Action): boolean {
  const { phase } = step.match;
  switch (phase.kind) {
    case "roll":
      return startTurn(step, phase, action);
    case "trade":
      return answerTrade(step, phase, action);
    case "buy":
    case "raise":
      return build(step, phase, action);
    case "toll":
      return answerToll(step, phase, action);
    case "rob":
      if (action.kind !== "rob" || !robbable(step.match).includes(action.seat)) return false;
      rob(step, action.seat);
      return true;
    case "boon":
      return takeBoon(step, phase, action);
    case "debt":
      return settleDebt(step, phase, action);
    case "gift":
      return give(step, phase, action);
    case "minigame":
    case "over":
      return false;
  }
}

/** One trade offer, if any, and then the roll. */
function startTurn(step: Step, { offered }: In<"roll">, action: Action): boolean {
  if (action.kind === "roll") roll(step);
  else if (action.kind === "offer" && !offered) {
    const { to, give: offer, take } = action;
    return propose(step, { from: step.match.turn, to, give: offer, take });
  } else return false;
  return true;
}

/** Waits for the other player to answer, if this trade is possible at all. */
function propose(step: Step, trade: Trade): boolean {
  if (!tradeFits(step.match, trade)) return false;
  step.wait({ kind: "trade", trade });
  return true;
}

/** Whatever the answer, the player whose turn it is goes on to roll, unless it is a counter for them to answer. */
function answerTrade(step: Step, { trade }: In<"trade">, action: Action): boolean {
  if (action.kind === "counter") {
    const isCounter = trade.from !== step.match.turn;
    return !isCounter && propose(step, { from: trade.to, to: trade.from, give: action.give, take: action.take });
  }
  if (action.kind === "accept") for (const event of tradeEvents(trade)) step.emit(event);
  else if (action.kind !== "decline") return false;
  step.wait({ kind: "roll", offered: true });
  return true;
}

function takeBoon(step: Step, { offer }: In<"boon">, action: Action): boolean {
  if (action.kind !== "boon" || !offer.includes(action.boon)) return false;
  const seat = step.match.turn;
  step.emit({ kind: "boonGained", seat, boon: action.boon });
  if (action.boon === "gold") step.pay(null, seat, ECONOMY.boons.gold, "boon");
  endTurn(step);
  return true;
}

function settleDebt(step: Step, { creditor }: In<"debt">, action: Action): boolean {
  if (action.kind !== "handOver" || !settlesDebt(step.match, action.spaces)) return false;
  handOver(step, action.spaces, creditor);
  endTurn(step);
  return true;
}

function give(step: Step, { amount }: In<"gift">, action: Action): boolean {
  if (action.kind !== "gift" || !living(step.match).includes(action.seat)) return false;
  step.pay(null, action.seat, amount, "gift");
  endTurn(step);
  return true;
}

function build(step: Step, phase: In<"buy" | "raise">, action: Action): boolean {
  const { turn } = step.match;
  const shrine = shrineAt(step.match, phase.space);
  if (action.kind === "claim" && phase.kind === "buy") {
    step.pay(turn, null, shrine.price, "shrine");
    step.emit({ kind: "claimed", seat: turn, space: phase.space });
  } else if (action.kind === "raise" && phase.kind === "raise") {
    step.pay(turn, null, templeCost(shrine), "temple");
    step.emit({ kind: "raised", seat: turn, space: phase.space });
  } else if (action.kind !== "pass") return false;
  endTurn(step);
  return true;
}

function answerToll(step: Step, { owner, amount }: In<"toll">, action: Action): boolean {
  const { turn, players } = step.match;
  if (action.kind === "pay") owe(step, owner, amount, "toll");
  else if (action.kind === "duel") {
    if (duel(step, turn, owner) === turn) endTurn(step);
    else owe(step, owner, amount * 2, "duel");
  } else if (action.kind === "ward" && players[turn].boons.includes("ward")) {
    step.emit({ kind: "boonUsed", seat: turn, boon: "ward" });
    endTurn(step);
  } else return false;
  return true;
}

function roll(step: Step): void {
  const seat = step.match.turn;
  const bonus = spend(step, seat, "swift");
  const dice: [number, number] = [die(step.random), die(step.random)];
  step.emit({ kind: "rolled", seat, dice, bonus });
  walk(step, dice[0] + dice[1] + bonus);
}

function walk(step: Step, steps: number): void {
  const seat = step.match.turn;
  const from = step.match.players[seat].at;
  step.emit({ kind: "moved", seat, from, steps });
  if (from + steps >= SPACE_COUNT) step.pay(null, seat, ECONOMY.passGate, "gate");
  land(step);
}

function land(step: Step): void {
  const { match, random } = step;
  const { at, boons } = match.players[match.turn];
  switch (match.spaces[at]?.kind) {
    case "shrine":
      return visit(step, at);
    case "fate":
      return drawFate(step);
    case "boon": {
      const free = BOON_IDS.filter((b) => b === "gold" || !boons.includes(b));
      const without = free.length > 3 ? pick(free, random) : null;
      return step.wait({ kind: "boon", offer: free.filter((b) => b !== without) });
    }
    case "thief": {
      const [target, ...others] = robbable(match);
      if (others.length > 0) return step.wait({ kind: "rob" });
      return target === undefined ? endTurn(step) : rob(step, target);
    }
    case "minigame": {
      const times = (id: string): number => match.played.filter((p) => p === id).length;
      const fewest = Math.min(...PLAYABLE_MINIGAMES.map(times));
      const id = pick(
        PLAYABLE_MINIGAMES.filter((m) => times(m) === fewest),
        random,
      );
      return step.wait({ kind: "minigame", id });
    }
    case "gate":
    case undefined:
      return endTurn(step);
  }
}

function visit(step: Step, space: number): void {
  const { match } = step;
  const { money } = match.players[match.turn];
  const shrine = shrineAt(match, space);
  if (shrine.owner === null) {
    if (money >= shrine.price) return step.wait({ kind: "buy", space });
  } else if (shrine.owner !== match.turn) {
    const amount = toll(shrine, match.spaces, match.round);
    return step.wait({ kind: "toll", space, owner: shrine.owner, amount });
  } else if (shrine.level === 1 && money >= templeCost(shrine)) return step.wait({ kind: "raise", space });
  endTurn(step);
}

function drawFate(step: Step): void {
  const { match, random } = step;
  const { turn, players } = match;
  const { fates } = ECONOMY;
  const card = pick(FATE_IDS, random);
  step.emit({ kind: "fate", seat: turn, card });
  if (card === "lose") return owe(step, null, fates.lose, "fate");
  if (card === "carry") return walk(step, fates.carry);
  if (card === "gain") step.pay(null, turn, fates.gain, "fate");
  if (card === "tithe") {
    for (const r of rivals(match, turn)) step.pay(r, turn, Math.min(fates.tithe, players[r].money), "fate");
  }
  if (card === "swap") {
    const elsewhere = rivals(match, turn).filter((r) => players[r].at !== players[turn].at);
    if (elsewhere.length > 0) step.emit({ kind: "swapped", seat: turn, with: pick(elsewhere, random) });
  }
  endTurn(step);
}

function rob(step: Step, victim: Seat): void {
  const { players, turn } = step.match;
  step.pay(victim, turn, Math.min(ECONOMY.thief, players[victim].money), "thief");
  endTurn(step);
}

/** One die each until they differ. Returns the winner. */
function duel(step: Step, challenger: Seat, owner: Seat): Seat {
  const bonus: [number, number] = [spend(step, challenger, "wrath"), spend(step, owner, "wrath")];
  const rolls: [number, number][] = [];
  let lead = 0;
  while (lead === 0) {
    const pair: [number, number] = [die(step.random), die(step.random)];
    rolls.push(pair);
    lead = pair[0] + bonus[0] - pair[1] - bonus[1];
  }
  const winner = lead > 0 ? challenger : owner;
  step.emit({ kind: "duel", challenger, owner, rolls, bonus, winner });
  return winner;
}

/** Uses up a boon if the player holds it, and returns what it adds. */
function spend(step: Step, seat: Seat, boon: "swift" | "wrath"): number {
  if (!step.match.players[seat].boons.includes(boon)) return 0;
  step.emit({ kind: "boonUsed", seat, boon });
  return ECONOMY.boons[boon];
}

/** The player whose turn it is pays money first, then shrines. Null is the bank. Ends the turn unless they must choose. */
function owe(step: Step, creditor: Seat | null, amount: number, why: PaidFor): void {
  const { turn, players } = step.match;
  const paid = Math.min(amount, players[turn].money);
  step.pay(turn, creditor, paid, why);
  const left = amount - paid;
  if (left > 0) {
    const all = shrinesOf(step.match, turn);
    if (canKeepOne(step.match, all, left)) return step.wait({ kind: "debt", creditor, amount: left });
    const covered = totalWorth(step.match, all) >= left;
    handOver(step, all, creditor);
    if (!covered) step.emit({ kind: "eliminated", seat: turn, by: creditor });
  }
  endTurn(step);
}

function handOver(step: Step, spaces: readonly number[], to: Seat | null): void {
  for (const space of spaces) step.emit({ kind: "handedOver", space, from: step.match.turn, to });
}

const worths = (match: MatchState, spaces: readonly number[]): number[] =>
  spaces.map((s) => shrineWorth(shrineAt(match, s)));
const totalWorth = (match: MatchState, spaces: readonly number[]): number =>
  worths(match, spaces).reduce((sum, w) => sum + w, 0);
/** Whether these shrines would still cover the amount without the cheapest of them. */
const canKeepOne = (match: MatchState, spaces: readonly number[], amount: number): boolean =>
  spaces.length > 0 && totalWorth(match, spaces) - Math.min(...worths(match, spaces)) >= amount;

function endTurn(step: Step): void {
  const next = nextTurn(step.match);
  if (next === null) {
    const by = living(step.match).length < 2 ? "elimination" : "rounds";
    return step.wait({ kind: "over", standings: standings(step.match, step.random), by });
  }
  step.emit({ kind: "turn", ...next });
  step.wait({ kind: "roll", offered: false });
}

/** Null when the match is over. */
function nextTurn(match: MatchState): { round: number; seat: Seat } | null {
  const alive = living(match);
  if (alive.length < 2) return null;
  const later = turnOrder(match, match.round);
  const seat = later.slice(later.indexOf(match.turn) + 1).find((s) => alive.includes(s));
  if (seat !== undefined) return { round: match.round, seat };
  const round = match.round + 1;
  const first = turnOrder(match, round).find((s) => alive.includes(s));
  return first === undefined || round > ECONOMY.rounds ? null : { round, seat: first };
}

function turnOrder({ starter }: MatchState, round: number): Seat[] {
  const first = (starter + round - 1) % SEATS.length;
  return [...SEATS.slice(first), ...SEATS.slice(0, first)];
}

/** The richest first. Shuffling before a stable sort settles ties at random. Then the shades, last one out first. */
function standings(match: MatchState, random: Random): Seat[] {
  const alive = shuffle(living(match), random).toSorted((a, b) => worth(match, b) - worth(match, a));
  return [...alive, ...match.shades.toReversed()];
}
