import { GODS, type Mark } from "../match/icons.ts";
import { item, TAU, type V3 } from "../scene/math.ts";
import { SPACE_COUNT } from "../../shared/board/spaces.ts";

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

/** The shaded color of each side of the board. */
const DARK = ["#7a1440", "#4a1a8c", "#1d2f8c", "#7a1010"] as const;
/** The god of each side, cheapest first. */
export const SIDES: readonly (Mark & { dark: string })[] = GODS.styx.map((god, i) => ({ ...god, dark: item(DARK, i) }));

export const SPACE_STONE = ["#5c3a60", "#1c0a22"] as const;
export const SPACE_FACE = ["#4a2c50", "#241028"] as const;
export const SPACE_GOLD = "#d99a34";
