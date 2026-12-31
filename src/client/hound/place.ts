import type * as T from "three";
import { HOUND } from "../../shared/minigames/hound/tuning.ts";
import { backdrop, lamp, liquid } from "../scene/elements.ts";
import { Hound } from "../scene/hound.ts";
import { inked, type Part } from "../scene/ink.ts";
import { hash } from "../scene/math.ts";
import { solid } from "../scene/models.ts";
import { GILT, LAVA, RIVER_FIRE, ROCK } from "../scene/palette.ts";
import { brazier, brokenColumn, column, rock, spike } from "../scene/props.ts";

const FLOOR = ["#6c4570", "#150716"] as const;
const COLUMNS = [
  [-15, -4, 7],
  [15, -4, 7],
  [-10.5, -12, 7.6],
  [10.5, -12, 7.6],
] as const;
const BROKEN = [
  [-16, 5, 2.6, 4],
  [16, 6, 2.2, 7],
] as const;

export const HOUND_Z = -7.6;
export function theHound(): Hound {
  const hound = new Hound();
  hound.root.position.set(0, -0.7, HOUND_Z);
  hound.root.scale.setScalar(1.2);
  return hound;
}

const foot = (x: number, z: number): Part => rock(ROCK, [x, -1.8, z], [2, 0.8, 1.6], Math.round(x + z + 40));

/** Teeth of stone behind the hound, and more hanging over it. */
const teeth = (): Part[] =>
  Array.from({ length: 24 }, (_, i) => [
    spike(["#5a1630", "#1c0512"], { radius: 0.9 + hash(i, 1), height: 7 + hash(i, 2) * 12 }, teethAt(i, 3.4, -3, 3), i),
    spike(
      ["#4a1230", "#150410"],
      { radius: 0.9 + hash(i, 4), height: 5 + hash(i, 5) * 9 },
      teethAt(i, 3.6, 22, 6),
      i,
      true,
    ),
  ]).flat();
const teethAt = (i: number, apart: number, y: number, seed: number): [number, number, number] => [
  (i - 12) * apart,
  y,
  (y < 0 ? -22 : -18) - hash(i, seed) * (y < 0 ? 8 : 6),
];

/** Everything in the arena that never moves. */
export function scenery(): T.Object3D[] {
  const river = liquid(110, 80, LAVA, { scale: 0.2, speed: 0.3, line: 0.95, toward: [0.3, 1] });
  river.position.y = -1.9;
  const stones = [
    solid("arena", [FLOOR, GILT], { at: [0, 0, HOUND.arena.middle] }),
    rock(ROCK, [0, -2, -8.6], [8.5, 1.6, 4], 5),
    ...COLUMNS.flatMap(([x, z, height]) => [column([x, -1.7, z], height, 0.7), foot(x, z)]),
    ...BROKEN.flatMap(([x, z, height, seed]) => [brokenColumn([x, -1.7, z], height, 0.7, seed), foot(x, z)]),
    ...teeth(),
  ];
  const braziers = [-11.4, 11.4].flatMap((x) => {
    const made = brazier(RIVER_FIRE, 1.4);
    made.position.set(x, -0.9, -4.2);
    return [made, lamp(RIVER_FIRE[1], 14, 11, [x * 0.95, 2.4, -3])];
  });
  return [
    backdrop({ top: "#12030f", mid: "#7a1230", low: "#1c0412", cloud: "#b8233f" }),
    river,
    inked(stones, 2.8),
    ...braziers,
    lamp("#ff5a3c", 9, 16, [0, 3, -4]),
  ];
}
