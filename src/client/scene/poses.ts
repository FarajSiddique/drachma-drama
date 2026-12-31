import type { HeroId } from "../../shared/heroes.ts";

export const BONES = [
  "hips",
  "chest",
  "head",
  "armL",
  "armR",
  "foreL",
  "foreR",
  "legL",
  "legR",
  "shinL",
  "shinR",
  "cape",
  "cape2",
] as const;
export type Bone = (typeof BONES)[number];
export const MOVES = ["idle", "run", "hop", "dash", "strike", "stun", "cheer", "kneel"] as const;
export type Move = (typeof MOVES)[number];

/** How each bone is turned. Bones left out stay as they are. */
export interface Pose {
  bones: Partial<Record<Bone, readonly [x: number, y?: number, z?: number]>>;
  /** Added to the height of the hips. */
  lift: number;
}
export interface Moment {
  id: HeroId;
  /** Runs on for ever, for moves that repeat. */
  phase: number;
  /** From 0 to 1, for moves that happen once. */
  progress: number;
}

const { sin, cos, abs, max, PI } = Math;

const idle = ({ id, phase }: Moment): Pose => {
  const s = sin(phase);
  const shield = id === "spear";
  const heavy = id === "forge";
  return {
    bones: {
      legL: [-0.1, 0, 0.09],
      legR: [0.1, 0, -0.09],
      shinL: [0.14],
      shinR: [0.08],
      armL: [shield ? -0.35 : -0.1, 0, 0.26 + s * 0.02],
      armR: [heavy ? -0.5 : -0.22, 0, -0.3 - s * 0.02],
      foreL: [shield ? -0.9 : -0.35],
      foreR: [heavy ? -0.6 : -0.35],
      chest: [0.03 + s * 0.015, 0.12],
      head: [0.04, -0.1 + sin(phase * 0.35) * 0.15],
      cape: [0.1 + s * 0.04],
      cape2: [0.06 + sin(phase - 0.8) * 0.06],
    },
    lift: s * 0.008,
  };
};

const run = ({ phase }: Moment): Pose => {
  const [s, c] = [sin(phase), cos(phase)];
  return {
    bones: {
      legL: [-s * 0.95],
      legR: [s * 0.95],
      shinL: [0.35 + max(0, -c) * 1.2],
      shinR: [0.35 + max(0, c) * 1.2],
      armL: [s * 0.7, 0, 0.25],
      armR: [-s * 0.5 - 0.2, 0, -0.3],
      foreL: [-1],
      foreR: [-0.9],
      chest: [0.22, s * 0.16],
      head: [-0.12],
      cape: [0.75 + sin(phase * 1.4) * 0.12],
      cape2: [0.35 + sin(phase * 1.4 - 1) * 0.25],
    },
    lift: abs(c) * 0.08 - 0.04,
  };
};

const hop = ({ progress }: Moment): Pose => {
  const tuck = sin(progress * PI);
  return {
    bones: {
      legL: [-1.1 * tuck],
      legR: [-0.35 * tuck],
      shinL: [1.4 * tuck],
      shinR: [1.1 * tuck],
      armL: [-1.2 * tuck, 0, 0.7],
      armR: [-0.9 * tuck, 0, -0.7],
      foreL: [-0.6],
      foreR: [-0.6],
      chest: [0.12],
      head: [0],
      cape: [0.3 + tuck],
      cape2: [0.4],
    },
    lift: 0,
  };
};

const dash = (): Pose => ({
  bones: {
    chest: [0.75],
    legL: [0.8],
    legR: [-0.9],
    shinL: [0.5],
    shinR: [0.9],
    armL: [0.9, 0, 0.5],
    armR: [0.9, 0, -0.5],
    head: [-0.5],
    cape: [1.25],
    cape2: [0.3],
  },
  lift: -0.16,
});

const strike = ({ progress }: Moment): Pose => {
  const winding = progress < 0.3;
  const w = winding ? -1 : 1;
  return {
    bones: {
      chest: [0.25, w * 0.85],
      armR: [-1.5, w * 0.5, winding ? -1.1 : 0.7],
      foreR: [winding ? -1.2 : -0.1],
      armL: [-0.4, 0, 0.9],
      foreL: [-0.9],
      legL: [-0.55],
      legR: [0.6],
      shinL: [0.6],
      shinR: [0.4],
      cape: [0.6, w * -0.4],
    },
    lift: 0,
  };
};

const stun = ({ phase }: Moment): Pose => {
  const sway = sin(phase * 9);
  return {
    bones: {
      chest: [-0.45, sway * 0.1],
      head: [-0.5, 0, sway * 0.3],
      armL: [-0.5, 0, 1.3],
      armR: [-0.5, 0, -1.3],
      foreL: [-0.4],
      foreR: [-0.4],
      legL: [-0.3],
      legR: [0.25],
    },
    lift: -0.08,
  };
};

const cheer = ({ phase }: Moment): Pose => ({
  bones: {
    armR: [-2.9 + sin(phase * 4) * 0.15, 0, -0.2],
    foreR: [-0.1],
    armL: [-0.3, 0, 0.6],
    foreL: [-1.7],
    chest: [-0.12],
    head: [-0.18],
    legL: [0],
    legR: [0],
    shinL: [0.05],
    shinR: [0.05],
  },
  lift: abs(sin(phase * 3)) * 0.12,
});

const kneel = ({ phase }: Moment): Pose => ({
  bones: {
    chest: [0.5],
    head: [0.6, 0, sin(phase) * 0.05],
    armL: [-0.15, 0, 0.22],
    armR: [-0.15, 0, -0.22],
    foreL: [-0.25],
    foreR: [-0.25],
    legL: [-0.2, 0, 0.12],
    legR: [-0.2, 0, -0.12],
    shinL: [1.75],
    shinR: [1.75],
    cape: [0.05],
    cape2: [0.1],
  },
  lift: -0.52,
});

export const POSES: Record<Move, (at: Moment) => Pose> = { idle, run, hop, dash, strike, stun, cheer, kneel };
