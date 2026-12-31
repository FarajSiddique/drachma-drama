import type { Glyph } from "../glyphs.ts";
import { item, TAU, type V3 } from "../scene/math.ts";
import { SPACE_COUNT, type SpaceKind } from "../../shared/board/spaces.ts";

/** The path is an ellipse with these radii. */
export const RX = 15;
export const RZ = 10.2;

/** Equal steps around the ellipse, starting front left and running clockwise as seen from above. */
function loop(): V3[] {
  const points = Array.from({ length: 721 }, (_, i): V3 => {
    const a = Math.PI * 0.72 - (i / 720) * TAU;
    return [Math.cos(a) * RX, 0, Math.sin(a) * RZ];
  });
  let length = 0;
  const lengths = points.map((p, i) => {
    const before = points[i - 1] ?? p;
    return (length += Math.hypot(p[0] - before[0], p[2] - before[2]));
  });
  return Array.from({ length: SPACE_COUNT }, (_, i) =>
    item(
      points,
      lengths.findIndex((l) => l >= (i / SPACE_COUNT) * length),
    ),
  );
}
/** Where each space is. */
export const SPOTS: readonly V3[] = loop();

/** Shrines stand outside the path, and always on the far side of their space so they never hide it. */
export const PLOTS: readonly V3[] = SPOTS.map(([x, y, z]) => {
  const [nx, nz] = [x / RX, -Math.abs(z / RZ)];
  const k = 2.45 / Math.hypot(nx, nz);
  return [x + nx * k, y, z + nz * k];
});

export interface Mark {
  glyph: Glyph;
  color: string;
}
/** The god of each side of the board, cheapest first. Their names are in names.ts. */
export const GODS: readonly (Mark & { dark: string })[] = [
  { glyph: "pomegranate", color: "#ff5f8f", dark: "#7a1440" },
  { glyph: "torch", color: "#c07bff", dark: "#4a1a8c" },
  { glyph: "star", color: "#6fa2ff", dark: "#1d2f8c" },
  { glyph: "sword", color: "#ff5236", dark: "#7a1010" },
];
export const MARKS: Record<Exclude<SpaceKind, "shrine">, Mark> = {
  gate: { glyph: "gate", color: "#ffd46a" },
  fate: { glyph: "fates", color: "#c9b2ff" },
  boon: { glyph: "boon", color: "#7dffc0" },
  thief: { glyph: "thief", color: "#ffb35c" },
  // ivory, which no other space uses
  minigame: { glyph: "wreath", color: "#fff1cf" },
};

export const SPACE_STONE = ["#5c3a60", "#1c0a22"] as const;
export const SPACE_FACE = ["#4a2c50", "#241028"] as const;
export const SPACE_GOLD = "#d99a34";
