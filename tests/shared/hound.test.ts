import { expect, test } from "vitest";
import type { Random } from "../../src/shared/board/chance.ts";
import { SEATS, type Seat } from "../../src/shared/heroes.ts";
import { houndRules as rules } from "../../src/shared/minigames/hound/rules.ts";
import {
  edge,
  isOut,
  type Attack,
  type Fighter,
  type HoundEvent,
  type HoundState,
} from "../../src/shared/minigames/hound/state.ts";
import { ticks, type Input } from "../../src/shared/minigames/minigame.ts";
import { botInputs, seeded } from "./play.ts";

const middle: Random = () => 0.5;
const IDLE: Input = { x: 0, y: 0, dash: false, strike: false };
const RIGHT: Input = { ...IDLE, x: 1 };
const LEFT: Input = { ...IDLE, x: -1 };
type Pressed = Partial<Record<Seat, Input>>;

/** The hound sleeps, and everyone stands far apart unless placed. */
function quiet(placed: Partial<Record<Seat, Partial<Fighter>>> = {}): HoundState {
  const state = rules.create(middle);
  state.nextVolleyAt = Infinity;
  const spots = { 0: { x: -6, z: 0 }, 1: { x: 6, z: 0 }, 2: { x: -6, z: 4 }, 3: { x: 6, z: 4 } };
  for (const s of SEATS) Object.assign(state.fighters[s], spots[s], placed[s]);
  return state;
}
function play(state: HoundState, pressed: Pressed, seconds: number): HoundEvent[] {
  const inputs = { 0: IDLE, 1: IDLE, 2: IDLE, 3: IDLE, ...pressed };
  return Array.from({ length: ticks(seconds) }, () => rules.step(state, inputs, middle)).flat();
}
/** Presses it for one tick, then lets go and waits. */
function tap(state: HoundState, pressed: Pressed, seconds: number): HoundEvent[] {
  return [...play(state, pressed, 1 / 30), ...play(state, {}, seconds)];
}
/** Fire across the middle of the arena, from left to right. */
function fire(state: HoundState, lands: number, extra: Partial<Attack> = {}): void {
  const [warnedAt, landsAt] = [state.tick, state.tick + ticks(lands)];
  const lane = { kind: "lane", x: -11, z: 2, head: 1, angle: Math.PI / 2, width: 1.5, length: 22 } as const;
  const times = { id: 1, warnedAt, landsAt, endsAt: landsAt + 26, missedBy: [] };
  state.attacks.push({ ...lane, ...times, ...extra } as Attack);
}
function rock(state: HoundState, x: number, z: number): void {
  fire(state, 0, { kind: "rock", x, z, radius: 2.1 });
}
const ranking = (state: HoundState, random = middle): Seat[] => rules.results(state, random).map((p) => p.seat);
const hearts = (state: HoundState): number[] => state.fighters.map((f) => f.hearts);
const out = (at: number): Partial<Fighter> => ({ hearts: 0, doing: { kind: "out", at } });

test("every screen is told who shoved whom, who fell, who burned and who went out", () => {
  const state = quiet({ 0: { x: 8, z: 1.2 }, 1: { x: 9.6, z: 2, hearts: 1 }, 2: { x: 8, z: 2.8 }, 3: { x: -3, z: 2 } });
  const strike: Input = { ...RIGHT, strike: true };
  expect(tap(state, { 0: strike, 2: strike }, 1)).toEqual([
    { kind: "shoved", seat: 1, by: [0, 2] },
    { kind: "fell", seat: 1 },
    { kind: "out", seat: 1 },
  ]);
  rock(state, -4, 2);
  expect(play(state, {}, 0.5)).toEqual([{ kind: "burned", seat: 3, by: "rock" }]);
});

test("the results say how long everyone lasted, their hearts and which places were a coin flip", () => {
  const state = quiet({ 0: out(600), 1: { hearts: 2 }, 2: out(600), 3: out(900) });
  state.tick = 900;
  const [first, second, ...rest] = rules.results(state, middle);
  expect(first).toEqual({ seat: 1, tied: false, hearts: 2, seconds: 30 });
  expect(second).toEqual({ seat: 3, tied: false, hearts: 0, seconds: 30 });
  expect(rest).toHaveLength(2);
  for (const p of rest) expect(p).toMatchObject({ tied: true, hearts: 0, seconds: 20 });
});

test("everyone starts with three hearts, and who gets the outer spots is random", () => {
  const starts = Array.from({ length: 40 }, (_, seed) => rules.create(seeded(seed)));
  expect(hearts(starts[0]!)).toEqual([3, 3, 3, 3]);
  for (const seat of SEATS) {
    expect(new Set(starts.map((s) => s.fighters[seat].x))).toEqual(new Set([-5.1, -1.7, 1.7, 5.1]));
  }
});

const speed = (x: number, y: number): number => {
  const state = quiet({ 0: { x: 0, z: 2 } });
  play(state, { 0: { ...IDLE, x, y } }, 0.5);
  return Math.hypot(state.fighters[0].x, state.fighters[0].z - 2);
};

test("walking goes where it is pushed, no faster diagonally or for a cheater", () => {
  expect(speed(1, 0)).toBeGreaterThan(2);
  expect(speed(1, 1)).toBeCloseTo(speed(1, 0));
  expect(speed(50, 0)).toBeCloseTo(speed(1, 0));
  expect(speed(0.5, 0)).toBeLessThan(speed(1, 0));
});

test("walking and dashing stop at the edge", () => {
  const state = quiet({ 1: { x: 10, z: 2 } });
  play(state, { 1: { ...RIGHT, dash: true } }, 5);
  expect(edge(state.fighters[1])).toBeCloseTo(1);
  expect(hearts(state)).toEqual([3, 3, 3, 3]);
});

test("a dash passes through fire and other heroes, and needs a moment before the next one", () => {
  const state = quiet({ 0: { x: 0, z: 0 }, 1: { x: 1.5, z: 0 } });
  fire(state, 0, { x: 2, z: -5, angle: 0, width: 0.3 });
  play(state, {}, 0.1);
  play(state, { 0: { ...RIGHT, dash: true } }, 0.2);
  expect(state.fighters[0].x).toBeGreaterThan(3.5);
  expect(state.fighters[0].hearts).toBe(3);
  const after = state.fighters[0].x;
  play(state, { 0: { ...RIGHT, dash: true } }, 0.2);
  expect(state.fighters[0].x - after).toBeLessThan(3);
});

test("a strike shoves whoever is in front, not behind", () => {
  const state = quiet({ 0: { x: 0, z: 2 }, 1: { x: 1.5, z: 2 }, 2: { x: -1.5, z: 2 } });
  tap(state, { 0: { ...RIGHT, strike: true } }, 0.6);
  expect(state.fighters[1].x).toBeGreaterThan(3.5);
  expect(state.fighters[2].x).toBeCloseTo(-1.5);
  expect(hearts(state)).toEqual([3, 3, 3, 3]);
});

test("two heroes who strike together shove each other", () => {
  const state = quiet({ 0: { x: -1, z: 2 }, 3: { x: 1, z: 2 } });
  tap(state, { 0: { ...RIGHT, strike: true }, 3: { ...LEFT, strike: true } }, 0.6);
  expect(state.fighters[0].x).toBeLessThan(-3);
  expect(state.fighters[3].x).toBeCloseTo(-state.fighters[0].x);
});

test("nobody can be shoved again for a second", () => {
  const state = quiet({ 0: { x: 0, z: 2 }, 1: { x: 1.5, z: 2 } });
  const shoveAgain = (): number => {
    Object.assign(state.fighters[0], { x: 0, z: 2, kx: 0 });
    Object.assign(state.fighters[1], { x: 1.5, z: 2, kx: 0, vx: 0 });
    tap(state, { 0: { ...RIGHT, strike: true } }, 0.4);
    return state.fighters[1].x;
  };
  expect(shoveAgain()).toBeGreaterThan(3);
  expect(shoveAgain()).toBeLessThan(2);
  play(state, {}, 0.3);
  expect(shoveAgain()).toBeGreaterThan(3);
});

test("a shove does not protect from fire or rocks", () => {
  const burning = quiet({ 0: { x: 0, z: 2 }, 1: { x: 1.5, z: 2 } });
  fire(burning, 0.1, { x: 4, z: -5, angle: 0, width: 1.2 });
  tap(burning, { 0: { ...RIGHT, strike: true } }, 0.4);
  expect(hearts(burning)).toEqual([3, 2, 3, 3]);

  const falling = quiet({ 0: { x: 0, z: 2 }, 1: { x: 1.5, z: 2 } });
  play(falling, { 0: { ...RIGHT, strike: true } }, 0.2);
  rock(falling, falling.fighters[1].x + 1.5, 2);
  play(falling, {}, 0.2);
  expect(hearts(falling)).toEqual([3, 2, 3, 3]);
});

test("a shove near the edge costs a heart, then you are safe near the middle for a moment", () => {
  const state = quiet({ 0: { x: 8, z: 2 }, 1: { x: 9.6, z: 2 } });
  tap(state, { 0: { ...RIGHT, strike: true } }, 0.3);
  expect(state.fighters[1].doing.kind).toBe("fall");
  play(state, {}, 0.4);
  expect(hearts(state)).toEqual([3, 2, 3, 3]);
  expect(edge(state.fighters[1])).toBeLessThan(0.5);

  fire(state, 0, { z: 3, width: 3 });
  play(state, { 0: IDLE }, 0.8);
  expect(state.fighters[1].hearts).toBe(2);
});

test("a shove away from the edge does not reach it", () => {
  const state = quiet({ 0: { x: 5.5, z: 2 }, 1: { x: 7, z: 2 } });
  tap(state, { 0: { ...RIGHT, strike: true } }, 1);
  expect(hearts(state)).toEqual([3, 3, 3, 3]);
});

test("falling right after a burn costs a second heart", () => {
  const state = quiet({ 1: { x: 0, z: 8.2 } });
  fire(state, 0, { x: 0, z: -5, angle: 0 });
  play(state, {}, 0.7);
  expect(hearts(state)).toEqual([3, 1, 3, 3]);
});

test("fire and rocks are harmless until a tenth of a second after they land", () => {
  for (const attack of [{}, { kind: "rock", x: 0, z: 2, radius: 2.1 }] as const) {
    const state = quiet({ 2: { x: 0, z: 2 } });
    fire(state, 0.5, attack);
    play(state, {}, 0.5 + 2 / 30);
    expect(hearts(state)).toEqual([3, 3, 3, 3]);
    play(state, {}, 1 / 30);
    expect(hearts(state)).toEqual([3, 3, 2, 3]);
  }
});

test("losing the third heart puts you out, and the last hero standing ends the round", () => {
  const state = quiet({ 0: out(300), 1: out(200), 3: { x: 0, z: 2, hearts: 1 } });
  state.tick = 400;
  expect(rules.over(state)).toBe(false);
  fire(state, 0);
  play(state, {}, 0.2);
  expect(isOut(state.fighters[3])).toBe(true);
  expect(rules.over(state)).toBe(true);
  expect(ranking(state)).toEqual([2, 3, 0, 1]);
});

test("time runs out after 55 seconds, and hearts decide", () => {
  const state = quiet({ 0: { hearts: 1 }, 1: { hearts: 3 }, 2: out(900), 3: { hearts: 2 } });
  play(state, {}, 54.9);
  expect(rules.over(state)).toBe(false);
  play(state, {}, 1);
  expect(rules.over(state)).toBe(true);
  expect(state.tick).toBe(55 * 30);
  expect(ranking(state)).toEqual([1, 3, 0, 2]);
});

test("a fall that time cuts short still costs its heart", () => {
  const state = quiet({ 0: { doing: { kind: "fall", until: Infinity } }, 1: { hearts: 2 }, 2: { hearts: 1 } });
  state.tick = ticks(55);
  expect(rules.results(state, middle).map((p) => p.hearts)).toEqual([3, 2, 2, 1]);
  expect(ranking(state)[0]).toBe(3);
});

test("a tie is a coin flip, and shoves do not count", () => {
  const state = quiet({ 0: { x: 0, z: 2 }, 1: { x: 1.5, z: 2 }, 2: out(500), 3: out(500) });
  tap(state, { 0: { ...RIGHT, strike: true } }, 1);
  const random = seeded(1);
  const rankings = Array.from({ length: 400 }, () => ranking(state, random));
  for (const [place, seat] of [
    [0, 0],
    [0, 1],
    [2, 2],
    [2, 3],
  ] as const) {
    const share = rankings.filter((r) => r[place] === seat).length / rankings.length;
    expect(share).toBeGreaterThan(0.4);
    expect(share).toBeLessThan(0.6);
  }
});

const survive = (missedBy: Seat[]): number => {
  const state = quiet({ 0: { x: 0, z: 2 } });
  fire(state, 1.1, { missedBy });
  const random = seeded(3);
  for (let i = 0; i < ticks(2); i++) {
    rules.step(state, { 0: rules.bot(state, 0, random), 1: IDLE, 2: IDLE, 3: IDLE }, random);
  }
  return state.fighters[0].hearts;
};

test("a bot walks out of fire it noticed, and one it missed still burns it", () => {
  expect(survive([])).toBe(3);
  expect(survive([0])).toBe(2);
});

test("bots miss about 16% of attacks, whichever seat they play", () => {
  const random = seeded(5);
  const missed = [0, 0, 0, 0];
  let attacks = 0;
  for (let round = 0; round < 40; round++) {
    const state = rules.create(random);
    let last = 0;
    while (!rules.over(state)) {
      rules.step(state, botInputs(rules, state, random), random);
      for (const a of state.attacks.filter(({ id }) => id > last)) {
        attacks++;
        last = a.id;
        for (const s of a.missedBy) missed[s]!++;
      }
    }
  }
  for (const n of missed) expect(Math.abs(n / attacks - 0.16)).toBeLessThan(0.04);
});

const mirror = (seat: Seat): Seat => SEATS.toReversed()[seat]!;
const mirrorAll = <T>(bySeat: Record<Seat, T>): [T, T, T, T] => [bySeat[3], bySeat[2], bySeat[1], bySeat[0]];
const mirrorState = (state: HoundState): HoundState => ({
  ...state,
  fighters: mirrorAll(state.fighters),
  attacks: state.attacks.map((a) => ({ ...a, missedBy: a.missedBy.map(mirror) })),
});
const mirrorEvent = (e: HoundEvent): HoundEvent =>
  e.kind === "shoved"
    ? { ...e, seat: mirror(e.seat), by: e.by.map(mirror).toSorted((a, b) => a - b) }
    : { ...e, seat: mirror(e.seat) };
/** The order does not matter, because the events of one tick are listed by seat. */
const listed = (events: HoundEvent[]): string[] => events.map((e) => JSON.stringify(e)).toSorted();

// Counting wins would need far too many rounds: taking turns by seat moved them by only 2 points.
test("no seat has an advantage: with everyone's seat swapped, the same things happen", () => {
  const random = seeded(3);
  for (let round = 0; round < 15; round++) {
    const state = rules.create(random);
    while (!rules.over(state)) {
      const swapped = structuredClone(mirrorState(state));
      const inputs = botInputs(rules, state, random);
      for (const s of SEATS) {
        const seed = random() * 2 ** 32;
        expect(rules.bot(swapped, mirror(s), seeded(seed))).toEqual(rules.bot(state, s, seeded(seed)));
      }
      const events = rules.step(state, inputs, random);
      const swappedEvents = rules.step(swapped, mirrorAll(inputs), random);
      expect(listed(swappedEvents.map(mirrorEvent))).toEqual(listed(events));
      const back = mirrorState(swapped);
      for (const s of SEATS) {
        expect(back.fighters[s].x).toBeCloseTo(state.fighters[s].x, 6);
        expect(back.fighters[s].z).toBeCloseTo(state.fighters[s].z, 6);
        expect(back.fighters[s].hearts).toBe(state.fighters[s].hearts);
        expect(back.fighters[s].doing).toEqual(state.fighters[s].doing);
      }
    }
  }
});

test("the hound attacks from the start and gets faster", () => {
  const state = rules.create(middle);
  const random = seeded(2);
  const volleys: number[] = [];
  while (!rules.over(state)) {
    for (const f of state.fighters) f.hearts = 3;
    const before = state.volleys;
    rules.step(state, { 0: IDLE, 1: IDLE, 2: IDLE, 3: IDLE }, random);
    if (state.volleys > before) volleys.push(state.tick / 30);
  }
  expect(volleys[0]).toBeCloseTo(1.6);
  expect(volleys[1]! - volleys[0]!).toBeGreaterThan(2);
  expect(volleys.at(-1)! - volleys.at(-2)!).toBeCloseTo(1.15, 1);
});

const wholeRound = (copy: boolean): HoundState => {
  const random = seeded(11);
  let state = rules.create(random);
  while (!rules.over(state)) {
    rules.step(state, botInputs(rules, state, random), random);
    const sent = JSON.stringify(state);
    if (copy) state = JSON.parse(sent) as HoundState;
  }
  return state;
};

test("the same randomness gives the same round, even when sent over the network every tick", () => {
  expect(wholeRound(true)).toEqual(wholeRound(false));
});

test("a client predicts its own hero exactly while nobody touches it", () => {
  const server = quiet();
  const client = structuredClone(server);
  const presses: Input[] = [RIGHT, { ...IDLE, x: 0.7, y: 0.7, dash: true }, { ...LEFT, strike: true }, LEFT, IDLE];
  for (const input of presses) {
    for (let i = 0; i < 8; i++) {
      rules.step(server, { 0: input, 1: IDLE, 2: IDLE, 3: IDLE }, middle);
      rules.predict(client, 0, input);
    }
  }
  expect(client.fighters[0]).toEqual(server.fighters[0]);
  expect(client.fighters[0]).not.toEqual(quiet().fighters[0]);
});
