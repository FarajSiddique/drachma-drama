import { describe, expect, test } from "vitest";
import { Practice } from "../../src/client/dev/practice.ts";
import { Session, type DrawnHero, type Picture } from "../../src/client/hound/session.ts";
import type { Seat } from "../../src/shared/heroes.ts";
import { distance, type HoundState } from "../../src/shared/minigames/hound/state.ts";
import { HOUND } from "../../src/shared/minigames/hound/tuning.ts";
import type { Input } from "../../src/shared/minigames/minigame.ts";
import { seeded } from "../shared/play.ts";

const FRAME = 1000 / 60;
const IDLE: Input = { x: 0, y: 0, dash: false, strike: false };
const RIGHT: Input = { ...IDLE, x: 1 };
/** 40 to 70 ms each way, different for every message. */
function home(seed = 3): () => number {
  const wobble = seeded(seed);
  return () => 40 + wobble() * 30;
}

interface Shot extends Picture {
  now: number;
  /** What the room has at the same moment. */
  truth: HoundState;
}
interface Game {
  me?: Seat;
  seconds: number;
  lag?: (now: number) => number;
  press?: (now: number) => Input;
  rivals?: "bots" | ((state: HoundState, seat: Seat) => Input);
  setUp?: (state: HoundState) => void;
}
/** No attacks, and nobody in anyone's way. */
function quiet(state: HoundState): void {
  state.nextVolleyAt = Infinity;
  for (const [i, x] of [-9, -2.6, 2, 9].entries()) Object.assign(state.fighters[i]!, { x, z: i === 2 ? 5 : 2 });
}

/** Plays at 60 pictures a second. The round starts at 0. */
function play({ me = 2, seconds, lag = home(), press = () => IDLE, rivals = () => IDLE, setUp = quiet }: Game): Shot[] {
  const others = rivals === "bots" ? {} : { rivals };
  const room = new Practice(me, { random: seeded(5), lag, setUp, ...others });
  const session = new Session(me);
  const shots: Shot[] = [];
  room.start(0, 0);
  for (let now = 0; now < seconds * 1000; now += FRAME) {
    for (const { item, at } of room.update(now)) session.receive(item, at);
    session.advance(
      now,
      () => press(now),
      (input) => {
        room.send(input, now);
        return true;
      },
    );
    const picture = session.picture(now, FRAME / 1000);
    if (picture) shots.push({ ...picture, now, truth: structuredClone(room.state) });
  }
  return shots;
}
const hero = (shot: Shot, seat: Seat): DrawnHero => shot.heroes[seat]!;
/** How far a hero is drawn from where it was in the picture before, for every picture. */
const strides = (shots: Shot[], seat: Seat): number[] =>
  shots.slice(1).map((shot, i) => distance(hero(shot, seat), hero(shots[i]!, seat)));
/** Nothing sent in these 345 ms arrives until the end of them. */
const freeze = (now: number): number => (now > 2000 && now < 2345 ? 2345 - now + 30 : 30);
const gone = (now: number): number => (now > 2000 ? 60_000 : 30);
const weave = (now: number): Input => (now < 2200 ? { ...IDLE, x: Math.sin(now / 300), y: -0.5 } : IDLE);
const circle = (state: HoundState): Input => ({
  ...IDLE,
  x: Math.sin(state.tick / 12),
  y: Math.cos(state.tick / 12),
});
const WALK = (HOUND.walk.speed * FRAME) / 1000;

describe("your own hero", () => {
  test("moves at once, long before the room could answer", () => {
    const shots = play({ seconds: 1, lag: () => 150, press: (now) => (now >= 500 ? RIGHT : IDLE) });
    const at = (ms: number): DrawnHero =>
      hero(
        shots.find((s) => s.now >= ms)!,
        2,
      );
    expect(at(590).x - at(490).x).toBeGreaterThan(0.2);
  });

  test.each([1, 2, 3, 4, 5, 6])("walks smoothly while messages arrive unevenly, connection %i", (seed) => {
    const shots = play({ seconds: 3, lag: home(seed), press: weave });
    expect(Math.max(...strides(shots, 2))).toBeLessThan(WALK * 1.6);
    expect(distance(hero(shots.at(-1)!, 2), shots.at(-1)!.truth.fighters[2])).toBeLessThan(0.05);
  });

  test.each([1, 2, 3, 4, 5, 6])("never dashes back and forth, connection %i", (seed) => {
    let dashed = false;
    const press = (now: number): Input => {
      const dash = now > 1000 && !dashed;
      dashed ||= dash;
      return { ...RIGHT, dash };
    };
    const shots = play({ seconds: 1.4, lag: home(seed), press });
    const steps = shots.slice(1).map((shot, i) => hero(shot, 2).x - hero(shots[i]!, 2).x);
    expect(Math.min(...steps.slice(30))).toBeGreaterThan(0);
    expect(Math.max(...steps)).toBeGreaterThan(WALK * 2);
  });

  test("slides to where the room says when a rival has shoved it", () => {
    const shots = play({
      seconds: 2,
      setUp: (state) => {
        quiet(state);
        Object.assign(state.fighters[1], { x: 0, z: 2, face: Math.PI / 2 });
        Object.assign(state.fighters[2], { x: 1.5, z: 2 });
      },
      rivals: (state, seat) => ({ ...IDLE, strike: seat === 1 && state.tick === 20 }),
    });
    const shoved = shots.findIndex((s) => s.events.some((e) => e.kind === "shoved"));
    expect(shoved).toBeGreaterThan(0);
    // it was already moving in the room, so the first picture catches up, but never in one jump
    expect(Math.max(...strides(shots, 2))).toBeLessThan(1);
    expect(distance(hero(shots.at(-1)!, 2), shots.at(-1)!.truth.fighters[2])).toBeLessThan(0.05);
  });

  test("sees fire at the tick its own moves will count", () => {
    const shots = play({
      seconds: 3,
      lag: () => 60,
      press: () => RIGHT,
    });
    const { tick, truth } = shots.at(-1)!;
    // a message sent now is used about 60 ms, or 2 ticks, from now
    expect(tick - truth.tick).toBeGreaterThan(0.5);
    expect(tick - truth.tick).toBeLessThan(4);
  });
});

describe("rivals", () => {
  test("move smoothly while messages arrive unevenly", () => {
    const moving = strides(play({ seconds: 4, rivals: circle }), 1).slice(60);
    expect(Math.max(...moving)).toBeLessThan(WALK * 1.4);
    expect(Math.min(...moving)).toBeGreaterThan(WALK * 0.6);
  });

  test("do not stop or jump in the worst freeze we measured", () => {
    const moving = strides(play({ seconds: 4, rivals: circle, lag: freeze }), 1).slice(60);
    expect(Math.max(...moving)).toBeLessThan(WALK * 2.5);
    expect(Math.min(...moving)).toBeGreaterThan(WALK * 0.2);
  });

  test("slide to where they stopped when the first update after a freeze is already old", () => {
    const { state } = new Practice(2, { random: seeded(5), lag: () => 0, setUp: quiet });
    const session = new Session(2);
    const walked = (tick: number): HoundState => {
      const now = structuredClone(state);
      now.tick = tick;
      const stopped = tick > 30;
      Object.assign(now.fighters[1], { x: -8 + Math.min(tick, 30) * 0.22, vx: stopped ? 0 : HOUND.walk.speed });
      return now;
    };
    const none = [0, 0, 0, 0];
    const xs: number[] = [];
    let next = 1;
    for (let now = 0; now < 1700; now += FRAME) {
      // nothing for 345 ms after tick 30, then only tick 33
      const at = next <= 30 ? next * 33.3 : 1345;
      if (next <= 31 && at <= now) {
        const tick = next === 31 ? 33 : next;
        session.receive({ kind: "playing", state: walked(tick), events: [], used: none, silent: none }, at);
        next++;
      }
      const picture = session.picture(now, FRAME / 1000);
      if (picture) xs.push(picture.heroes[1]!.x);
    }
    expect(Math.max(...xs.slice(1).map((x, i) => Math.abs(x - xs[i]!)))).toBeLessThan(0.8);
    expect(xs.at(-1)).toBeCloseTo(-1.4, 1);
  });

  test("stand still when nothing arrives for longer, and stay in the arena", () => {
    const shots = play({ seconds: 4, rivals: () => RIGHT, lag: gone });
    expect(Math.max(...strides(shots, 1).slice(-60))).toBe(0);
    expect(hero(shots.at(-1)!, 1).fighter.vx).toBe(0);
    expect(hero(shots.at(-1)!, 1).x).toBeLessThanOrEqual(HOUND.arena.x);
  });
});

test("a fall with one heart left takes it only when the room says so", () => {
  const shots = play({
    seconds: 3,
    lag: () => 100,
    setUp: (state) => {
      quiet(state);
      Object.assign(state.fighters[1], { x: 7.5, z: 2, face: Math.PI / 2 });
      Object.assign(state.fighters[2], { x: 9.5, z: 2, hearts: 1 });
    },
    rivals: (state, seat) => ({ ...IDLE, strike: seat === 1 && state.tick === 20 }),
  });
  const mine = shots.map((s) => hero(s, 2).fighter);
  expect(mine.some((f) => f.doing.kind === "fall")).toBe(true);
  expect(mine.at(-1)!.doing.kind).toBe("out");
  expect(mine.filter((f) => f.doing.kind === "out" && f.hearts > 0)).toHaveLength(0);
});

test("a bot that goes out on the same tick as you does not leave you standing", () => {
  const room = new Practice(2, { random: seeded(5), lag: () => 0, setUp: quiet });
  const session = new Session(2);
  const at = (tick: number) => ({ ...structuredClone(room.state), tick });
  const [used, silent] = [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];
  session.receive({ kind: "playing", state: at(100), events: [], used, silent }, 0);
  const events = ([1, 2] as const).map((seat) => ({ kind: "out", seat }) as const);
  session.receive({ kind: "playing", state: at(400), events, used, silent }, 33);
  // rivals are drawn a little in the past
  const { heroes } = session.picture(300, 0.016)!;
  expect(heroes.map((h) => h.fighter.doing.kind)).toEqual(["free", "out", "out", "free"]);
});

test("a whole round against bots ends on the hit that put you out, not on where the bots went after it", () => {
  const room = play({ seconds: 60, setUp: () => {}, rivals: "bots" });
  const last = room.at(-1)!;
  expect(last.winner).not.toBeNull();
  expect(hero(last, 2).fighter.doing.kind).toBe("out");
  expect(room.flatMap((s) => s.events).filter((e) => e.kind === "out" && e.seat === 2)).toHaveLength(1);
  for (const seat of [0, 1, 3] as const) {
    // someone coming back from a fall does jump
    const jumps = strides(room, seat).filter((d) => d > 1.5);
    const falls = room.flatMap((s) => s.events).filter((e) => e.kind === "fell" && e.seat === seat);
    expect(jumps.length).toBeLessThanOrEqual(falls.length);
  }
});
