import { TICK_RATE, ticks, type Input } from "../minigame.ts";
import { SEATS } from "../../heroes.ts";
import {
  distance,
  edge,
  isStanding,
  isUntouchable,
  type Fighter,
  type Fighters,
  type HoundEvent,
  type Spot,
} from "./state.ts";
import { HOUND } from "./tuning.ts";

const { arena, body, burn, dash, drag, fall, shove, strike, walk } = HOUND;
const GRIP = 1 - Math.exp(-walk.grip / TICK_RATE);
const DRAG = Math.exp(-drag / TICK_RATE);

export const createFighter = (x: number): Fighter => ({
  x,
  z: 4,
  vx: 0,
  vz: 0,
  kx: 0,
  kz: 0,
  face: Math.PI,
  heading: { x: 0, y: 0 },
  hearts: HOUND.hearts,
  doing: { kind: "free" },
  dashFrom: 0,
  safeUntil: 0,
  shovableFrom: 0,
});

/** Turns what is pressed into walking, dashing or striking. */
export function act(f: Fighter, input: Input, tick: number): void {
  // Someone sending more than a full push must not be faster than everyone else.
  const push = Math.max(1, Math.hypot(input.x, input.y));
  f.heading = { x: input.x / push, y: input.y / push };
  if ("until" in f.doing && f.doing.until <= tick) {
    if (f.doing.kind === "fall") climbBack(f, tick);
    else f.doing = { kind: "free" };
  }
  if (f.doing.kind !== "free" && f.doing.kind !== "strike") return;

  const swinging = f.doing.kind === "strike";
  const { x, y } = f.heading;
  if (!swinging && Math.hypot(x, y) > 0.1) f.face = Math.atan2(x, y);
  const speed = walk.speed * (swinging ? strike.slow : 1);
  f.vx += (x * speed - f.vx) * GRIP;
  f.vz += (y * speed - f.vz) * GRIP;

  if (input.dash && f.dashFrom <= tick) {
    f.doing = { kind: "dash", until: tick + ticks(dash.time) };
    f.dashFrom = tick + ticks(dash.wait);
    f.vx = Math.sin(f.face) * dash.speed;
    f.vz = Math.cos(f.face) * dash.speed;
  } else if (input.strike && !swinging) {
    f.doing = { kind: "strike", landsAt: tick + ticks(strike.windUp), until: tick + ticks(strike.time) };
  }
  if (isLanding(f, tick)) {
    f.kx += Math.sin(f.face) * strike.lunge;
    f.kz += Math.cos(f.face) * strike.lunge;
  }
}

const isLanding = ({ doing }: Fighter, tick: number): boolean => doing.kind === "strike" && doing.landsAt === tick;

/** All strikes landing this tick count at once, so two heroes can shove each other and no seat goes first. */
export function landStrikes(fighters: Fighters, tick: number): HoundEvent[] {
  const events: HoundEvent[] = [];
  const strikers = SEATS.filter((s) => isLanding(fighters[s], tick));
  for (const seat of SEATS) {
    const target = fighters[seat];
    if (isUntouchable(target, tick) || target.shovableFrom > tick) continue;
    const by = strikers.filter((s) => s !== seat && inReach(fighters[s], target));
    if (by.length === 0) continue;
    const away = (axis: "x" | "z"): number =>
      by
        .map((s) => fighters[s])
        .reduce((sum, f) => sum + (target[axis] - f[axis]) / Math.max(distance(f, target), 0.001), 0);
    knock(target, [away("x"), away("z")], shove, tick);
    target.shovableFrom = tick + ticks(shove.again);
    events.push({ kind: "shoved", seat, by });
  }
  return events;
}

function inReach(striker: Fighter, target: Fighter): boolean {
  const d = distance(striker, target);
  const ahead = (target.x - striker.x) * Math.sin(striker.face) + (target.z - striker.z) * Math.cos(striker.face);
  return d <= strike.reach && ahead >= strike.arc * d;
}

function knock(f: Fighter, [dx, dz]: [number, number], hit: { speed: number; stun: number }, tick: number): void {
  const length = Math.max(Math.hypot(dx, dz), 0.001);
  f.vx = 0;
  f.vz = 0;
  f.kx = (dx / length) * hit.speed;
  f.kz = (dz / length) * hit.speed;
  f.doing = { kind: "stun", until: tick + ticks(hit.stun) };
}

export function move(f: Fighter): void {
  if (f.doing.kind === "out") return;
  f.kx *= DRAG;
  f.kz *= DRAG;
  f.x += (f.vx + f.kx) / TICK_RATE;
  f.z += (f.vz + f.kz) / TICK_RATE;
}

/** Heroes cannot stand inside each other, but can dash through. Every push is measured before anyone moves. */
export function pushApart(fighters: readonly Fighter[]): void {
  const solid = fighters.filter((f) => isStanding(f) && f.doing.kind !== "dash");
  const pushes = solid.map((f) => {
    const push = { x: 0, z: 0 };
    for (const other of solid) {
      const d = distance(f, other);
      if (d >= body || d === 0) continue;
      const half = (body - d) / 2 / d;
      push.x += (f.x - other.x) * half;
      push.z += (f.z - other.z) * half;
    }
    return push;
  });
  for (const [i, f] of solid.entries()) {
    f.x += pushes[i]?.x ?? 0;
    f.z += pushes[i]?.z ?? 0;
  }
}

/** Stops a hero at the edge. True if they were knocked hard enough to go over it instead. */
export function holdAtEdge(f: Fighter, tick: number): boolean {
  const e = edge(f);
  if (e <= 1 || !isStanding(f)) return false;
  if (f.doing.kind === "stun" && Math.hypot(f.kx, f.kz) > fall.speed) {
    f.doing = { kind: "fall", until: tick + ticks(fall.time) };
    return true;
  }
  f.x /= e;
  f.z = arena.middle + (f.z - arena.middle) / e;
  return false;
}

/** Where someone who fell off here comes back. */
export const backFrom = ({ x }: Spot): Spot => ({ x: x * 0.3, z: arena.middle + 1 });

/** A fall always costs a heart, even right after a burn. */
function climbBack(f: Fighter, tick: number): void {
  Object.assign(f, backFrom(f));
  f.kx = 0;
  f.kz = 0;
  f.doing = { kind: "free" };
  loseHeart(f, tick);
}

/** Hit by fire or a rock, and thrown in this direction. False if nothing can touch them right now. */
export function hurt(f: Fighter, direction: [number, number], tick: number): boolean {
  if (isUntouchable(f, tick)) return false;
  knock(f, direction, burn, tick);
  loseHeart(f, tick);
  return true;
}

function loseHeart(f: Fighter, tick: number): void {
  f.hearts--;
  f.safeUntil = tick + ticks(HOUND.safe);
  if (f.hearts === 0) f.doing = { kind: "out", at: tick };
}
