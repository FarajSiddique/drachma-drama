import type { Seat } from "../heroes.ts";
import { ECONOMY } from "./economy.ts";

export type SpaceKind = "gate" | "shrine" | "fate" | "boon" | "thief" | "minigame";

export type Space =
  | { kind: Exclude<SpaceKind, "shrine"> }
  /** `side` is 0 to 3 and matches the board's gods. Level 1 is a shrine, level 2 a temple. */
  | { kind: "shrine"; side: number; price: number; owner: Seat | null; level: 1 | 2 };
export const SPACE_COUNT = 24;
export type Shrine = Extract<Space, { kind: "shrine" }>;

const SIDES = [0, 1, 2, 3] as const;
const PRICES = [
  [60, 70, 85],
  [100, 110, 125],
  [140, 150, 165],
  [180, 190, 205],
] as const;
/** Each side: a corner, shrine, shrine, Fates, shrine, then one more special space. */
const CORNERS = ["gate", "minigame", "thief", "minigame"] as const;
const LAST = ["boon", "minigame", "boon", "minigame"] as const;

export function createSpaces(): Space[] {
  return SIDES.flatMap((side): Space[] => {
    const shrine = (n: 0 | 1 | 2): Space => ({ kind: "shrine", side, price: PRICES[side][n], owner: null, level: 1 });
    return [{ kind: CORNERS[side] }, shrine(0), shrine(1), { kind: "fate" }, shrine(2), { kind: LAST[side] }];
  });
}

const nearest5 = (n: number): number => Math.round(n / 5) * 5;

/** Whether one player owns every shrine on this shrine's side. */
export const inFullSet = (shrine: Shrine, spaces: readonly Space[]): boolean =>
  shrine.owner !== null &&
  spaces.every((s) => s.kind !== "shrine" || s.side !== shrine.side || s.owner === shrine.owner);

/** What a rival owes for landing on an owned shrine. `round` starts at 1. */
export function toll(shrine: Shrine, spaces: readonly Space[], round: number): number {
  if (shrine.owner === null) return 0;
  return nearest5(
    shrine.price *
      ECONOMY.tollRate *
      ECONOMY.tollScale *
      (1 + ECONOMY.tollGrowth * (round - 1)) *
      (shrine.level === 2 ? ECONOMY.templeToll : 1) *
      (inFullSet(shrine, spaces) ? ECONOMY.fullSetToll : 1),
  );
}

export const templeCost = (shrine: Shrine): number => nearest5(shrine.price * ECONOMY.templeCost);

/** What a shrine counts for, both in the final score and when paying a debt. */
export const shrineWorth = (shrine: Shrine): number => shrine.price * shrine.level;

/** Money plus property, which decides the winner after the last round. */
export function netWorth(seat: Seat, money: number, spaces: readonly Space[]): number {
  return spaces.reduce((sum, s) => sum + (s.kind === "shrine" && s.owner === seat ? shrineWorth(s) : 0), money);
}
