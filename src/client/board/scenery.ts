import type * as T from "three";
import { backdrop, flame, lamp, liquid } from "../scene/elements.ts";
import { inked, type Part } from "../scene/ink.ts";
import { Hound } from "../scene/hound.ts";
import { hash, item, TAU } from "../scene/math.ts";
import { solid } from "../scene/models.ts";
import { GILT, LAVA, RIVER_FIRE, ROCK, STONE } from "../scene/palette.ts";
import { brazier, brokenColumn, column, rock, spike } from "../scene/props.ts";
import { RX, RZ, SPOTS } from "./styx.ts";

const FAR = ["#7d1f3a", "#250716"] as const;
const PILE = ["#3a2140", "#10050f"] as const;

/** Jagged palace skyline: towers with temples on top. */
function palace(): Part[] {
  return Array.from({ length: 15 }, (_, i) => {
    const x = (i - 7) * 5.4 + (hash(i, 1) - 0.5) * 3;
    const height = 7 + hash(i, 2) * 9 + (Math.abs(i - 7) < 3 ? 5 : 0);
    const z = -30 - hash(i, 3) * 7;
    const trim = ["#c4602c", "#4a1220"] as const;
    return [
      solid("tower", [FAR, trim], { at: [x, -5, z], scale: [1.05, height / 10, 1.02] }),
      solid("temple4", [FAR, trim, ["#a3263c", "#3c0a1c"], [FAR[1], "#0c0612"]], {
        at: [x, height - 5, z],
        scale: [1.1, 1.3, 3 / 2.8],
      }),
      spike(FAR, { radius: 0.7, height: 3 + hash(i, 5) * 5 }, [x + 2.6, height - 6, z + 1], i),
    ];
  }).flat();
}

/** Paving from each space to the next, and the stones that hold every space up. */
function path(): Part[] {
  return SPOTS.flatMap((a, i) => {
    const b = item(SPOTS, (i + 1) % SPOTS.length);
    const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
    return [
      solid("slab", [["#5a3a62", "#1a0a20"]], {
        at: [(a[0] + b[0]) / 2, -0.26, (a[2] + b[2]) / 2],
        rot: [0, Math.atan2(dx, dz), 0],
        scale: [1, 1, Math.hypot(dx, dz) / 2.2],
      }),
      solid("pile", [PILE], { at: [a[0], -1.9, a[2]], rot: [0, i, 0] }),
    ];
  });
}

const foot = (x: number, z: number): Part => rock(ROCK, [x, -1.3, z], [1.9, 0.7, 1.5], Math.round(x * 3 + z));
function ruins(): Part[] {
  const whole = [
    [-20, -8.5, 6.4],
    [20, -8.5, 6.4],
    [-12.5, -14.4, 6.8],
    [12.5, -14.4, 6.8],
    [-6, -15.6, 6.8],
    [6, -15.6, 6.8],
  ] as const;
  const broken = [
    [-21, 2.5, 3.4, 3],
    [21, 3.5, 2.6, 5],
  ] as const;
  return [
    ...whole.flatMap(([x, z, height]) => [column([x, -1.2, z], height, 0.62), foot(x, z)]),
    ...broken.flatMap(([x, z, height, seed]) => [brokenColumn([x, -1.2, z], height, 0.62, seed), foot(x, z)]),
  ];
}

function rocks(): Part[] {
  const inRiver = Array.from({ length: 26 }, (_, i) => {
    const a = (i / 26) * TAU + hash(i, 7) * 0.2;
    const r = 1.28 + hash(i, 8) * 0.45;
    const color = i % 3 === 0 ? (["#5a2440", ROCK[1]] as const) : ROCK;
    return rock(
      color,
      [Math.cos(a) * RX * r, -1.3, Math.sin(a) * RZ * r - 1],
      [0.7 + hash(i, 9) * 1.2, 0.5 + hash(i, 10) * 0.9, 0.7 + hash(i, 11)],
      i + 20,
    );
  });
  // teeth that frame the top of the cavern
  const hanging = Array.from({ length: 18 }, (_, i) =>
    spike(
      ["#4a1530", "#1a0512"],
      { radius: 0.9 + hash(i, 12) * 1.2, height: 4 + hash(i, 13) * 8 },
      [(i - 8.5) * 4.6, 25, -20 - hash(i, 14) * 8],
      i,
      true,
    ),
  );
  return [...inRiver, ...hanging];
}

const JARS = [
  [-4.6, 3],
  [4.8, 2.6],
  [-18.6, 6.6],
] as const;
const BRAZIERS = [
  [-5.6, -0.4, 1.6, 1.5],
  [5.6, -0.4, 1.6, 1.5],
  [-9, -1, -13, 1.7],
  [9, -1, -13, 1.7],
] as const;

const DAIS = [0, -0.35, -1.6] as const;
/** The hound on its dais. */
export function theHound(): Hound {
  const hound = new Hound();
  hound.root.position.set(...DAIS);
  hound.root.scale.setScalar(1.02);
  return hound;
}

/** Everything on the Styx board that is the same in every match, apart from the hound. */
export function scenery(): T.Object3D[] {
  const river = liquid(130, 110, LAVA, { scale: 0.2, speed: 0.16, line: 0.95, toward: [0.9, 0.25] });
  river.position.y = -1.25;
  const door = flame(9, ["#5c0a20", "#d3203a", "#ff9a4c"], 1.05);
  door.position.set(0, -1.6, -18);
  door.scale.set(0.95, 0.82, 1);
  const stones = [
    solid("dais", [["#6a3f6c", "#160818"], GILT], { at: DAIS }),
    ...path(),
    ...ruins(),
    ...rocks(),
    ...JARS.map(([x, z]) =>
      solid(
        "amphora",
        [
          ["#c2502c", "#5a1420"],
          ["#2a1426", "#1a0d18"],
        ],
        { at: [x, -0.4, z], rot: [0, x, 0], scale: 1.5 },
      ),
    ),
    solid("gate", [["#6a4468", STONE[1]], GILT], { at: [0, -1.2, -17.5] }),
  ];
  const braziers = BRAZIERS.map(([x, y, z, scale]) => {
    const made = brazier(RIVER_FIRE, scale);
    made.position.set(x, y, z);
    return made;
  });
  return [
    backdrop({ top: "#12030f", mid: "#6e1030", low: "#1c0412", cloud: "#a8203c" }),
    river,
    inked(palace(), 2),
    inked(stones, 2.8),
    door,
    ...braziers,
    lamp(RIVER_FIRE[1], 12, 11, [-5.6, 2.6, 2.6]),
    lamp(RIVER_FIRE[1], 12, 11, [5.6, 2.6, 2.6]),
    lamp("#ff3a2c", 60, 26, [0, 1.5, -13]),
  ];
}
