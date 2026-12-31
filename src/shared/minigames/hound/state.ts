import type { Seat } from "../../heroes.ts";
import type { Placed } from "../minigame.ts";
import { HOUND } from "./tuning.ts";

export interface Spot {
  x: number;
  z: number;
}

/** What a hero is busy with. One at a time. Every number is the tick when something happens. */
export type Doing =
  | { kind: "free" }
  | { kind: "dash"; until: number }
  | { kind: "strike"; landsAt: number; until: number }
  | { kind: "stun"; until: number }
  /** Over the edge, and back near the middle at `until`. */
  | { kind: "fall"; until: number }
  | { kind: "out"; at: number };

export interface Fighter extends Spot {
  /** Walking or dashing. */
  vx: number;
  vz: number;
  /** Being knocked, kept apart from walking so hits feel heavy. */
  kx: number;
  kz: number;
  /** Angle, where 0 faces the camera. */
  face: number;
  /** The direction pressed last. Bots hold it between two thoughts. */
  heading: { x: number; y: number };
  hearts: number;
  doing: Doing;
  /** Ticks. */
  dashFrom: number;
  safeUntil: number;
  shovableFrom: number;
}

interface AttackBase extends Spot {
  id: number;
  /** Ticks: when the warning shows, when fire or rock lands, and when it is gone. */
  warnedAt: number;
  landsAt: number;
  endsAt: number;
  /** Seats that do not notice it while a bot plays them. It hurts them all the same. */
  missedBy: Seat[];
}
export type Attack =
  /** `x` and `z` are where it leaves the hound. An `angle` of 0 points at the camera. `width` is half of it. */
  | (AttackBase & { kind: "lane"; head: number; angle: number; width: number; length: number })
  | (AttackBase & { kind: "rock"; radius: number });

export type Fighters = [Fighter, Fighter, Fighter, Fighter];

/** One round as plain data. Safe to show to everyone. */
export interface HoundState {
  tick: number;
  /** By seat. */
  fighters: Fighters;
  attacks: Attack[];
  /** How many times the hound has attacked. */
  volleys: number;
  nextVolleyAt: number;
  nextAttackId: number;
}

/** What happened to someone in one tick. Everything else can be seen in the state. */
export type HoundEvent =
  /** `by` has more than one seat when several strikes land together. */
  | { kind: "shoved"; seat: Seat; by: Seat[] }
  | { kind: "burned"; seat: Seat; by: Attack["kind"] }
  /** Over the edge. The heart is lost on coming back. */
  | { kind: "fell"; seat: Seat }
  /** Lost the last heart, right after a burn or on coming back from a fall. */
  | { kind: "out"; seat: Seat };

export interface HoundPlace extends Placed {
  hearts: number;
  /** How long they lasted. The whole round for anyone still in at the end. */
  seconds: number;
}

export const isOut = (f: Fighter): boolean => f.doing.kind === "out";

/** Whether a hero is on the ground and in the game, so they can be touched. */
export const isStanding = (f: Fighter): boolean => f.doing.kind !== "out" && f.doing.kind !== "fall";

/** Neither attacks nor shoves do anything to this hero right now. */
export const isUntouchable = (f: Fighter, tick: number): boolean =>
  !isStanding(f) || f.doing.kind === "dash" || f.safeUntil > tick;

/** 0 in the middle of the arena, 1 at the edge, more outside. */
export const edge = ({ x, z }: Spot): number => Math.hypot(x / HOUND.arena.x, (z - HOUND.arena.middle) / HOUND.arena.z);

export const distance = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.z - b.z);

/** Whether a spot is inside an attack, or within `margin` of it. */
export function covers(attack: Attack, spot: Spot, margin: number): boolean {
  if (attack.kind === "rock") return distance(attack, spot) < attack.radius + margin;
  const [dx, dz] = [spot.x - attack.x, spot.z - attack.z];
  const [sin, cos] = [Math.sin(attack.angle), Math.cos(attack.angle)];
  const along = dx * sin + dz * cos;
  return along > 0 && along < attack.length && Math.abs(dx * cos - dz * sin) < attack.width + margin;
}
